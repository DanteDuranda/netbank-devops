import {inject, Injectable, signal} from '@angular/core';
import {TranslationService} from '../translation/translation';

export type NotificationType = 'success' | 'warning' | 'error';

export interface NotificationState {
  text: string;
  type: NotificationType;
}

const DEFAULT_DISMISS_MS = 5000;

@Injectable({ providedIn: 'root' })
export class NotificationService {
  notification = signal<NotificationState | null>(null);
  private translate: TranslationService = inject(TranslationService);
  private dismissTimer: ReturnType<typeof setTimeout> | null = null;

  /**
   * @param dismissAfterMs Auto-hide after this many ms. Use 0 to keep visible until dismissed.
   */
  show(text: string, type: NotificationType, dismissAfterMs: number = DEFAULT_DISMISS_MS): void {
    if (!text || !type)
      return;

    this.cancelDismissTimer();

    const notificationMessage = this.translate.translate(text);
    this.notification.set({ text: notificationMessage, type });

    if (dismissAfterMs > 0) {
      this.dismissTimer = setTimeout(() => {
        this.dismissTimer = null;
        this.notification.set(null);
      }, dismissAfterMs);
    }
  }

  clear(): void {
    this.cancelDismissTimer();
    this.notification.set(null);
  }

  private cancelDismissTimer(): void {
    if (this.dismissTimer != null) {
      clearTimeout(this.dismissTimer);
      this.dismissTimer = null;
    }
  }
}

