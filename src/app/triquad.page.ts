import { Component, signal } from '@angular/core';
import { IonContent, IonHeader, IonTitle, IonToolbar } from '@ionic/angular/standalone';
import { NgFor, NgIf, NgClass } from '@angular/common';

type Color = 'none' | 'red' | 'green' | 'blue';
type Mode = 'endless' | 'strategic';

interface Cell {
  id: number; quadrant: 0|1|2|3; indexInQuad: 0|1|2|3; color: Color;
}

function rng(n: number) { return Math.floor(Math.random() * n); }
const seedPalette: Color[] = ['red', 'green', 'blue'];

/** Intra-quadrant adjacency for X layout */
const ADJ_INTRA: Record<0|1|2|3, Array<0|1|2|3>> = {
  0: [1,3], 1: [0,2], 2: [1,3], 3: [0,2],
};

function crossNeighbor(q: 0|1|2|3, idx: 0|1|2|3): { q: 0|1|2|3; idx: 0|1|2|3 } | null {
  if (q === 0 && idx === 1) return { q: 1, idx: 3 };
  if (q === 0 && idx === 2) return { q: 2, idx: 0 };
  if (q === 1 && idx === 3) return { q: 0, idx: 1 };
  if (q === 1 && idx === 2) return { q: 3, idx: 0 };
  if (q === 2 && idx === 0) return { q: 0, idx: 2 };
  if (q === 2 && idx === 1) return { q: 3, idx: 3 };
  if (q === 3 && idx === 0) return { q: 1, idx: 2 };
  if (q === 3 && idx === 3) return { q: 2, idx: 1 };
  return null;
}

@Component({
  selector: 'app-triquad',
  standalone: true,
  imports: [IonContent, IonHeader, IonTitle, IonToolbar, NgFor, NgIf, NgClass],
  template: `
    <ion-header>
      <ion-toolbar><ion-title>TriQuad</ion-title></ion-toolbar>
    </ion-header>

    <ion-content [fullscreen]="true">
      <div style="max-width:420px;margin:16px auto;font-family:system-ui;">
        <div style="display:flex;justify-content:space-between;margin-bottom:8px;gap:8px;align-items:center">
          <strong>Score: {{score()}}</strong>
          <span>Moves: {{moves()}}</span>
          <button (click)="reset()" style="padding:6px 10px;border:1px solid #111;border-radius:8px;background:#fff">Restart</button>
        </div>

        <svg viewBox="0 0 400 400" style="width:100%;border:2px solid #111;border-radius:12px;touch-action:manipulation">
          <line x1="200" y1="0" x2="200" y2="400" stroke="#111" stroke-width="2"></line>
          <line x1="0" y1="200" x2="400" y2="200" stroke="#111" stroke-width="2"></line>

          <ng-container *ngFor="let cell of cells()">
            <g (click)="onTap(cell.id)" [ngClass]="{'spawn-pop': isSpawned(cell.id)}" style="cursor:pointer">
              <!-- base triangle -->
              <polygon
                [attr.points]="triPoints(cell)"
                [attr.fill]="fill(cell.color)"
                [attr.stroke]="isSelected(cell.id) ? '#111' : '#222'"
                [attr.stroke-width]="isSelected(cell.id) ? 3 : 1.2">
              </polygon>

              <!-- valid move highlight overlay -->
              <polygon
                *ngIf="isValidDest(cell.id)"
                [attr.points]="triPoints(cell)"
                class="valid-overlay">
              </polygon>

              <!-- brief flash when just cleared -->
              <polygon
                *ngIf="isFlash(cell.id)"
                [attr.points]="triPoints(cell)"
                class="clear-flash">
              </polygon>
            </g>
          </ng-container>
        </svg>

        <div *ngIf="gameOver()" style="text-align:center;margin-top:12px">
          <h3>Game Over</h3>
          <button (click)="reset()" style="padding:8px 16px;border-radius:8px;border:1px solid #111;background:#fff">Restart</button>
        </div>
      </div>
    </ion-content>
  `,
})
export class TriquadPage {
  cells    = signal<Cell[]>(this.initCells());
  score    = signal(0);
  moves    = signal(0);
  mode     = signal<Mode>('endless');
  gameOver = signal(false);

  selectedId   = signal<number|null>(null);
  validDestIds = signal<number[]>([]);
  flashIds     = signal<number[]>([]);     // triangles that just cleared
  spawnedId    = signal<number|null>(null); // last spawned triangle

  private triDefs = [
    this.quadTriangles(0, 0), this.quadTriangles(200, 0),
    this.quadTriangles(0, 200), this.quadTriangles(200, 200),
  ];

  // ---------- helpers / geometry ----------
  private initCells(): Cell[] {
    const out: Cell[] = [];
    let id = 0;
    for (let q=0; q<4; q++) for (let i=0; i<4; i++)
      out.push({ id: id++, quadrant: q as 0|1|2|3, indexInQuad: i as 0|1|2|3, color: 'none' });
    const picks = new Set<number>();
    while (picks.size < 2) picks.add(rng(16));
    return out.map((c, idx) => picks.has(idx) ? ({ ...c, color: seedPalette[rng(seedPalette.length)] }) : c);
  }

  private groups(cells: Cell[]) {
    const g: number[][] = [[],[],[],[]];
    cells.forEach((c, idx) => g[c.quadrant].push(idx));
    g.forEach(arr => arr.sort((a,b) => cells[a].indexInQuad - cells[b].indexInQuad));
    return g;
  }

  private quadTriangles(x: number, y: number) {
    const w=200, h=200, cx=x+w/2, cy=y+h/2;
    // 0 Top, 1 Right, 2 Bottom, 3 Left
    return [
      `${x},${y} ${x+w},${y} ${cx},${cy}`,
      `${x+w},${y} ${x+w},${y+h} ${cx},${cy}`,
      `${x+w},${y+h} ${x},${y+h} ${cx},${cy}`,
      `${x},${y+h} ${x},${y} ${cx},${cy}`,
    ];
  }

  triPoints(cell: Cell) { return this.triDefs[cell.quadrant][cell.indexInQuad]; }

  fill(c: Color) {
    if (c==='red') return '#ef4444'; if (c==='green') return '#22c55e'; if (c==='blue') return '#3b82f6';
    return 'transparent';
  }

  isSelected = (id: number) => this.selectedId() === id;
  isValidDest = (id: number) => this.validDestIds().includes(id);
  isFlash     = (id: number) => this.flashIds().includes(id);
  isSpawned   = (id: number) => this.spawnedId() === id;

  // ---------- selection & valid-move hinting ----------
  private computeValidDests(from: Cell, cells: Cell[]): number[] {
    const res: number[] = [];
    // intra-quadrant neighbors
    for (const idx2 of ADJ_INTRA[from.indexInQuad]) {
      const j = cells.findIndex(c => c.quadrant === from.quadrant && c.indexInQuad === idx2);
      if (j >= 0) res.push(cells[j].id);
    }
    // cross-quadrant touching neighbor
    const cn = crossNeighbor(from.quadrant, from.indexInQuad);
    if (cn) {
      const j = cells.findIndex(c => c.quadrant === cn.q && c.indexInQuad === cn.idx);
      if (j >= 0) res.push(cells[j].id);
    }
    return res;
  }

  // ---------- reset ----------
  reset() {
    this.cells.set(this.initCells());
    this.score.set(0); this.moves.set(0);
    this.gameOver.set(false);
    this.selectedId.set(null); this.validDestIds.set([]);
    this.flashIds.set([]); this.spawnedId.set(null);
  }

  // ---------- core interaction ----------
  onTap(targetId: number) {
    if (this.gameOver()) return;

    const arr = this.cells().slice();
    const tIdx = arr.findIndex(c => c.id === targetId);
    if (tIdx < 0) return;
    const target = arr[tIdx];

    const sel = this.selectedId();

    // First tap: select shaded -> show valid moves
    if (sel === null) {
      if (target.color === 'none') return;
      this.selectedId.set(target.id);
      this.validDestIds.set(this.computeValidDests(target, arr));
      return;
    }

    // Tap same -> deselect
    if (sel === target.id) {
      this.selectedId.set(null); this.validDestIds.set([]);
      return;
    }

    // Have a selection; only allow move to a valid destination
    if (!this.validDestIds().includes(target.id)) {
      // switch selection if tapping another shaded
      if (target.color !== 'none') {
        this.selectedId.set(target.id);
        this.validDestIds.set(this.computeValidDests(target, arr));
      }
      return;
    }

    // Perform move (move if empty, else swap)
    const fIdx = arr.findIndex(c => c.id === sel);
    if (fIdx < 0) { this.selectedId.set(null); this.validDestIds.set([]); return; }
    const from = arr[fIdx];

    if (target.color === 'none') {
      arr[tIdx] = { ...target, color: from.color };
      arr[fIdx] = { ...from, color: 'none' };
    } else {
      const tmp = target.color;
      arr[tIdx] = { ...target, color: from.color };
      arr[fIdx] = { ...from, color: tmp };
    }

    this.moves.set(this.moves()+1);
    this.selectedId.set(null); this.validDestIds.set([]);

    // Check clears → flash then clear
    const groups = this.groups(arr);
    const toFlash: number[] = [];
    for (const g of groups) {
      const colors = g.map(i => arr[i].color);
      const allSame = colors.every(c => c === colors[0] && c !== 'none');
      if (allSame) {
        g.forEach(i => toFlash.push(arr[i].id));
      }
    }

    if (toFlash.length) {
      this.flashIds.set(toFlash);
      // after a short flash, actually clear them
      setTimeout(() => {
        const arr2 = this.cells().slice();
        for (const fid of toFlash) {
          const k = arr2.findIndex(c => c.id === fid);
          if (k >= 0) arr2[k] = { ...arr2[k], color: 'none' };
        }
        this.cells.set(arr2);
        this.score.set(this.score()+100 * (toFlash.length/4)); // +100 per quadrant
        this.flashIds.set([]);

        // then spawn after the clear animation completes
        this.spawnOne(arr2);
      }, 200); // flash duration (match CSS)
    } else {
      // no clear → spawn immediately
      this.spawnOne(arr);
    }
  }

  private spawnOne(arrIn: Cell[]) {
    const arr = arrIn.slice();
    const empties = arr.filter(c => c.color === 'none');
    if (empties.length > 0) {
      const targetCell = empties[rng(empties.length)];
      const sIdx = arr.findIndex(c => c.id === targetCell.id);
      arr[sIdx] = { ...targetCell, color: seedPalette[rng(seedPalette.length)] };
      this.cells.set(arr);
      this.spawnedId.set(arr[sIdx].id);
      // clear spawn highlight after a moment
      setTimeout(() => this.spawnedId.set(null), 180);
    } else {
      this.cells.set(arr);
      this.gameOver.set(true);
    }
  }
}
