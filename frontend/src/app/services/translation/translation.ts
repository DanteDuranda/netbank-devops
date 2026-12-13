import { Injectable, signal } from '@angular/core';
import { en } from '../../i18n/en';
import { hu } from '../../i18n/hu';

export type AppLanguage = 'en' | 'hu';

@Injectable({
  providedIn: 'root'
})
export class TranslationService {

  /** Reactive language; default Hungarian */
  readonly language = signal<AppLanguage>('hu');

  private translations = {
    en,
    hu
  };

  setLanguage(lang: AppLanguage): void {
    this.language.set(lang);
  }

  translate(key: string): string {
    const keys = key.split('.');
    let value: any = this.translations[this.language()];

    for (let k of keys) {
      value = value?.[k];
    }

    return value || key;
  }
}
