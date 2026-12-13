import { Component } from '@angular/core';
import {Dashboardcard} from '../../components/dashboard/dashboardcard/dashboardcard';
import {TranslatePipe} from '../../pipes/translate-pipe';
import {RouterLink, RouterLinkActive} from '@angular/router';

@Component({
  selector: 'app-dashboard',
  imports: [
    Dashboardcard,
    TranslatePipe,
  ],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
  standalone: true
})

export class Dashboard {
}
