import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'accountNumber',
  standalone: true
})
export class AccountNumberPipe implements PipeTransform {
  transform(value: string | number | null | undefined): string {
    if (value == null) {
      return '';
    }

    const digits = String(value).replace(/\D/g, '');
    if (!digits) {
      return '';
    }

    if (digits.length >= 16) {
      const normalized = digits.padStart(16, '0').slice(-16);
      return `${normalized.slice(0, 8)}-${normalized.slice(8, 16)}`;
    }

    // fallback format - szerintem mar deprecated lesz
    const normalized = digits.padStart(14, '0').slice(-14);
    return `${normalized.slice(0, 7)}-${normalized.slice(7, 14)}`;
  }
}

