import { NotificationService } from '../services/notification/notification';

export const RESTRICTED_ACCOUNT_MESSAGE_KEY = 'USER.ERROR.ACCOUNT_RESTRICTED';

export function notifyRestrictedAccountIfNeeded(
  error: unknown,
  notification: NotificationService
): boolean {
  const mk = (error as { error?: { messageKey?: string } })?.error?.messageKey;
  if (mk === RESTRICTED_ACCOUNT_MESSAGE_KEY) {
    notification.show(RESTRICTED_ACCOUNT_MESSAGE_KEY, 'error');
    return true;
  }
  return false;
}
