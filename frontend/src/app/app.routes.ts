import { Routes } from '@angular/router';
import {RegisterComponent} from './components/auth/register/register';
import {guestGuard} from './guards/guest.guard';
import {LoginComponent} from './components/auth/login/login';
import {Dashboard} from './views/dashboard/dashboard';
import {authGuard} from './guards/auth.guard';
import {AccountsComponent} from './views/accounts/accounts';
import {AccountViewComponent} from './views/account-view/account-view';
import {CreateAccountComponent} from './views/create-account/create-account';
import {TransactionStatisticsComponent} from './views/transaction-statistics/transaction-statistics';
import {ProfileComponent} from './views/profile/profile';
import {DebtRequestsComponent} from './views/debt-requests/debt-requests';
import { BankAppointmentsComponent } from './views/bank-appointments/bank-appointments';
import { AdminPanelComponent } from './views/admin-panel/admin-panel';
import { adminGuard } from './guards/admin.guard';
import { blockAdminDashboardGuard } from './guards/block-admin-dashboard.guard';


export const routes: Routes = [
  {
    path: 'register',
    component: RegisterComponent,
    canActivate: [guestGuard],
  },
  {
    path: 'login',
    component: LoginComponent,
    canActivate: [guestGuard],
  },
  {
    path: 'dashboard',
    component: Dashboard,
    canActivate: [authGuard, blockAdminDashboardGuard],
  },
  {
    path: 'statistics',
    component: TransactionStatisticsComponent,
    canActivate: [authGuard],
  },
  {
    path: 'profile',
    component: ProfileComponent,
    canActivate: [authGuard],
  },
  {
    path: 'debt-requests',
    component: DebtRequestsComponent,
    canActivate: [authGuard],
  },
  {
    path: 'appointments',
    component: BankAppointmentsComponent,
    canActivate: [authGuard],
  },
  {
    path: 'admin',
    component: AdminPanelComponent,
    canActivate: [authGuard, adminGuard],
  },
  {
    path: 'accounts/create',
    component: CreateAccountComponent,
    canActivate: [authGuard],
  },
  {
    path: 'accounts',
    component: AccountsComponent,
    canActivate: [authGuard],
  },
  {
    path: 'account/:accountNumber',
    component: AccountViewComponent,
    canActivate: [authGuard],
  },
  {
    path: '',
    redirectTo: 'dashboard', // TODO: ezt atnezni
    pathMatch: 'full',
  },
];
