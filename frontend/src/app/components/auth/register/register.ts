// register.component.ts
import {Component, signal} from '@angular/core';
import {FormBuilder, FormGroup, ReactiveFormsModule, ValidationErrors, Validators} from '@angular/forms';
import {AuthService} from '../../../services/auth/auth';
import {Router} from '@angular/router';
import {TranslatePipe} from '../../../pipes/translate-pipe';
import {passwordStrengthValidator} from '../../../validator/password.validator';

@Component({
  selector: 'app-register',
  standalone: true,
  templateUrl: './register.html',
  styleUrls: ['./register.scss'],
  imports: [ReactiveFormsModule, TranslatePipe],
})
export class RegisterComponent {
  registerForm: FormGroup;
  errorMessage = signal<string | null>(null);
  errors: string[] | null = null;
  submitted: boolean = false;

  constructor(private fb: FormBuilder, private authService: AuthService, private router: Router)
  {
    this.registerForm = this.fb.group({
      username: ['', [Validators.required]],
      foreName: ['', [Validators.required]],
      surName: ['', [Validators.required]],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required]],
      passwordAgain: ['', [Validators.required]]
    });

    this.registerForm.valueChanges.subscribe(() => {
      this.errors = passwordStrengthValidator(this.registerForm.value.password, this.registerForm.value.passwordAgain);
      this.submitted = false;

      if (this.errors && this.errors.length > 0) {

        const combined = this.errors.join('\n');
        this.errorMessage.set(combined);
      } else {
        this.errorMessage.set(null);
      }
    })
  }

  onSubmit() {
    if (!this.registerForm.valid)
      return;

    this.authService.register(this.registerForm.value).subscribe ({
      next: () => {
        this.router.navigate(['/login'], { queryParams: { pending: '1' } });
      },
      error: (err) => {
        if (err.error?.message === 'EMAIL_ALREADY_EXISTS')
          this.errorMessage.set('REGISTER.ERROR.EMAIL_TAKEN');
        else if (err.error?.message === 'USERNAME_ALREADY_EXISTS')
          this.errorMessage.set('REGISTER.ERROR.USERNAME_TAKEN');
        else
          this.errorMessage.set('REGISTER.ERROR.GENERIC');
      }
    });

    this.submitted = true;
  }
}
