import { AbstractControl, ValidationErrors } from '@angular/forms';

export function passwordStrengthValidator(password: string, passwordAgain: string): string[] | null {
  if (!password) return null;

  const errors: string[] = [];

  if (password.length < 8) {
    errors.push('REGISTER.ERROR.PASSWORD_LENGTH');
  }

  if (!/[A-Z]/.test(password)) {
    errors.push('REGISTER.ERROR.PASSWORD_UPPERCASE');
  }

  if (!/[a-z]/.test(password)) {
    errors.push('REGISTER.ERROR.PASSWORD_LOWERCASE');
  }

  const numberCount = (password.match(/\d/g) || []).length;
  if (numberCount < 3) {
    errors.push('REGISTER.ERROR.PASSWORD_NUMBER');
  }

  if (passwordAgain && passwordAgain.length !== 0 && password !== passwordAgain) {
    errors.push('REGISTER.ERROR.PASSWORD_MISMATCH');
  }

  return errors.length > 0 ? errors : null;
}
