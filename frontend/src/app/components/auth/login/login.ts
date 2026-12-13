import { Component, OnInit, signal } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslatePipe } from '../../../pipes/translate-pipe';
import { AuthService } from '../../../services/auth/auth';

@Component({
  selector: 'app-login',
  imports: [
    ReactiveFormsModule,
    TranslatePipe
  ],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class LoginComponent implements OnInit {
  loginForm: FormGroup;
  errors: string[] | null = null;
  errorMessage = signal<string | null>(null);
  infoMessage = signal<string | null>(null);
  submitted: boolean = false;

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private router: Router,
    private route: ActivatedRoute
  ) {
    this.loginForm = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required]],
    });
  }

  ngOnInit(): void {
    if (this.route.snapshot.queryParamMap.get('pending') === '1') {
      this.infoMessage.set('REGISTER.PENDING_INFO');
    }
  }

  protected onSubmit() {
    if (!this.loginForm.valid)
      return;

    this.errorMessage.set(null);
    this.authService.login(this.loginForm.value).subscribe({
      next: () => {
        const target = this.authService.isAdmin() ? '/admin' : '/dashboard';
        this.router.navigate([target]);
      },
      error: (err) => {
        const mk = err.error?.messageKey;
        if (mk === 'AUTH.ERROR.PENDING_APPROVAL') {
          this.errorMessage.set('LOGIN.ERROR.PENDING_APPROVAL');
        } else if (mk === 'AUTH.ERROR.ACCOUNT_SUSPENDED') {
          this.errorMessage.set('LOGIN.ERROR.ACCOUNT_SUSPENDED');
        } else if (err.error?.message === 'NOT_REGISTERED_EMAIL') {
          this.errorMessage.set('LOGIN.ERROR.NOT_REGISTERED_EMAIL');
        } else if (err.error?.message === 'WRONG_PASSWORD') {
          this.errorMessage.set('LOGIN.ERROR.WRONG_PASSWORD');
        } else if (err.status === 401) {
          this.errorMessage.set('LOGIN.ERROR.WRONG_PASSWORD');
        } else if (err.status === 403 && mk) {
          this.errorMessage.set(mk);
        } else {
          this.errorMessage.set('UNKNOWN_ERROR');
        }
      }
    });
  }
}
