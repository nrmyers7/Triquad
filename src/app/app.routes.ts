import { Routes } from '@angular/router';
import { TriquadPage } from './triquad.page';

export const routes: Routes = [
  { path: '', redirectTo: 'triquad', pathMatch: 'full' },
  { path: 'triquad', component: TriquadPage },
];
