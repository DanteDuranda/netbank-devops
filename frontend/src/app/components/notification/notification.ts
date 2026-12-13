import { Component, inject } from '@angular/core';
import { NotificationService } from '../../services/notification/notification';

@Component({
  selector: 'app-notification',
  standalone: true,
  templateUrl: './notification.html',
  styleUrl: './notification.scss'
})
export class NotificationComponent {
  protected notificationService = inject(NotificationService);

  protected clear(): void {
    this.notificationService.clear();
  }
}

