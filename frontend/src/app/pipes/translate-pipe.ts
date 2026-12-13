import { Pipe, PipeTransform } from '@angular/core';
import { TranslationService } from '../services/translation/translation';

@Pipe({
  name: 't',
  standalone: true,
  /** Must be impure so templates update when `TranslationService.language` changes without the key changing. */
  pure: false
})
export class TranslatePipe implements PipeTransform {

  constructor(private translation: TranslationService) {}

  transform(key: string | null, delimiter: string = ''): string {
    this.translation.language();

    if (!key) return '';

    if (delimiter && key.includes(delimiter)) {
      return key
        .split(delimiter)
        .map(k => this.translation.translate(k.trim()))
        .join('\n');
    }

    return this.translation.translate(key);
  }
}
