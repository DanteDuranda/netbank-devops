import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { TranslatePipe } from '../../pipes/translate-pipe';
import { AuthService } from '../../services/auth/auth';
import { TranslationService, AppLanguage } from '../../services/translation/translation';
import { NotificationService } from '../../services/notification/notification';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslatePipe],
  template: `
    <div class="profile-page app-page app-page--wide">
      <section class="profile-hero glass-card">
        <div class="profile-hero__copy">
          <h1>{{ 'PROFILE.TITLE' | t }}</h1>
          <p class="profile-hero__description">{{ 'PROFILE.DESCRIPTION' | t }}</p>
        </div>

        <div class="profile-card">
          <div class="profile-card__avatar">
            <div class="profile-card__avatar-frame">
              <img *ngIf="picture; else defaultAvatar" [src]="picture" alt="profile" />
              <ng-template #defaultAvatar>
                <div class="profile-card__avatar--placeholder">{{ initials(name, '') }}</div>
              </ng-template>
            </div>
          </div>

          <div class="profile-card__controls">
            <div class="profile-card__section profile-card__section--picture">
              <label class="ui-label">{{ 'PROFILE.PICTURE' | t }}</label>
              <div class="profile-card__picture-actions">
                <label class="file-label">
                  <input type="file" accept="image/*" (change)="onFileChange($event)" />
                  <span class="ui-btn ui-btn--compact">{{ 'PROFILE.CHANGE_PICTURE' | t }}</span>
                </label>
                <button type="button" class="ui-btn ui-btn--compact ui-btn--ghost" (click)="clearPicture()">{{ 'PROFILE.REMOVE_PICTURE' | t }}</button>
              </div>
            </div>

            <div class="profile-field">
              <label>{{ 'PROFILE.NAME' | t }}</label>
              <input class="ui-input" [(ngModel)]="name" name="profileName" />
            </div>

            <div class="profile-field">
              <label>{{ 'PROFILE.EMAIL' | t }}</label>
              <input class="ui-input" [value]="email" disabled />
            </div>

            <div class="profile-field">
              <label>{{ 'PROFILE.PHONE' | t }}</label>
              <input class="ui-input" [(ngModel)]="phone" name="profilePhone" placeholder="+36..." />
            </div>

            <div class="profile-field">
              <label>{{ 'PROFILE.LANGUAGE' | t }}</label>
              <select class="ui-select" [(ngModel)]="language" name="profileLanguage">
                <option value="hu">{{ 'PROFILE.LANGUAGE_HU' | t }}</option>
                <option value="en">{{ 'PROFILE.LANGUAGE_EN' | t }}</option>
              </select>
            </div>

            <div class="profile-actions">
              <button type="button" class="ui-btn" (click)="saveProfile()">{{ 'PROFILE.SAVE' | t }}</button>
            </div>
          </div>
        </div>
      </section>

      <section class="profile-search glass-card">
        <h2>{{ 'PROFILE.SEARCH_TITLE' | t }}</h2>
        <p class="profile-hero__description">{{ 'PROFILE.SEARCH_DESCRIPTION' | t }}</p>

        <div class="profile-search__form">
          <div class="profile-field">
            <label>{{ 'PROFILE.SEARCH_EMAIL' | t }}</label>
            <input class="ui-input" [(ngModel)]="searchEmail" name="searchEmail" />
          </div>

          <div class="profile-field">
            <label>{{ 'PROFILE.SEARCH_PHONE' | t }}</label>
            <input class="ui-input" [(ngModel)]="searchPhone" name="searchPhone" />
          </div>

          <button type="button" class="ui-btn" (click)="searchUsers()">{{ 'PROFILE.SEARCH' | t }}</button>
        </div>

        <div class="profile-table" *ngIf="searchResults.length > 0">
          <div class="profile-table__row profile-table__row--header profile-table__row--search">
            <span></span>
            <span>{{ 'PROFILE.SEARCH_EMAIL' | t }}</span>
            <span>{{ 'PROFILE.NAME' | t }}</span>
            <span>{{ 'PROFILE.PHONE' | t }}</span>
            <span></span>
          </div>

          <div class="profile-table__row profile-table__row--search" *ngFor="let user of searchResults">
            <span class="profile-table__avatar-cell">
              <div class="profile-table__avatar-frame">
                <img *ngIf="avatarSrc(user) as userAvatar; else userInitials" [src]="userAvatar" alt="profile" />
                <ng-template #userInitials>
                  <div class="profile-table__avatar--placeholder">{{ initials(user.foreName, user.surName) }}</div>
                </ng-template>
              </div>
            </span>
            <span>{{ user.email }}</span>
            <span>{{ user.foreName }} {{ user.surName }}</span>
            <span>{{ user.phoneNumber || '-' }}</span>
            <button type="button" class="ui-btn ui-btn--compact ui-btn--ghost" (click)="addContact(user)">{{ 'PROFILE.ADD_CONTACT' | t }}</button>
          </div>
        </div>
      </section>

      <section class="profile-contacts glass-card">
        <h2>{{ 'PROFILE.CONTACTS_TITLE' | t }}</h2>
        <div class="profile-table" *ngIf="contacts.length > 0; else noContacts">
          <div class="profile-table__row profile-table__row--header profile-table__row--contact">
            <span></span>
            <span>{{ 'PROFILE.SEARCH_EMAIL' | t }}</span>
            <span>{{ 'PROFILE.NAME' | t }}</span>
            <span>{{ 'PROFILE.PHONE' | t }}</span>
          </div>

          <div class="profile-table__row profile-table__row--contact" *ngFor="let c of contacts">
            <span class="profile-table__avatar-cell">
              <div class="profile-table__avatar-frame">
                <img *ngIf="avatarSrc(c) as contactAvatar; else contactInitials" [src]="contactAvatar" alt="profile" />
                <ng-template #contactInitials>
                  <div class="profile-table__avatar--placeholder">{{ initials(c.name, '') }}</div>
                </ng-template>
              </div>
            </span>
            <span>{{ c.email }}</span>
            <span>{{ c.name || '-' }}</span>
            <span>{{ c.phone || '-' }}</span>
          </div>
        </div>

        <ng-template #noContacts>
          <div class="chart-empty">{{ 'PROFILE.NO_CONTACTS' | t }}</div>
        </ng-template>
      </section>
    </div>
  `,
  styles: [
    `
    .profile-page { color: #f5f6f7; display: grid; gap: 24px; padding-block: 24px 32px; }
    .profile-hero, .profile-search, .profile-contacts { padding: 20px; }
    .profile-card { display:flex; gap:16px; align-items:flex-start; margin-top: 18px; }
    .profile-card__avatar-frame { width:96px; height:96px; border-radius:50%; background:#ffffff; display:flex; align-items:center; justify-content:center; overflow:hidden; border: 2px solid rgba(255,255,255,0.9); box-shadow: 0 0 0 2px rgba(0,0,0,0.12); }
    .profile-table__avatar-frame { width:48px; height:48px; border-radius:50%; background:#ffffff; display:flex; align-items:center; justify-content:center; overflow:hidden; border: 1px solid rgba(255,255,255,0.92); box-shadow: 0 0 0 1px rgba(0,0,0,0.12); }
    .profile-card__avatar-frame img,
    .profile-table__avatar-frame img { width:100%; height:100%; object-fit:cover; }
    .profile-card__avatar--placeholder,
    .profile-table__avatar--placeholder { width:100%; height:100%; border-radius:50%; background:#ffffff; color:#1f1f1f; display:flex; align-items:center; justify-content:center; font-size:32px; font-weight:700; }
    .profile-table__avatar--placeholder { font-size: 16px; }
    .profile-card__controls { display:flex; flex-direction:column; gap:10px; flex: 1; }
    .profile-card__section { display:flex; flex-direction:column; gap:8px; }
    .profile-card__section--picture { gap: 14px; }
    .profile-card__section--picture .ui-label { display: block; margin: 0 0 2px; padding-bottom: 2px; }
    .profile-card__picture-actions { display:flex; flex-direction:column; gap:14px; align-items: flex-start; padding-top: 4px; }
    .profile-card__picture-actions .file-label { display: block; }
    .profile-card__picture-actions .file-label .ui-btn { margin: 0; }
    .profile-field { display:flex; flex-direction:column; gap:6px; }
    .file-label input { display:none; }
    .ui-input { width: 100%; max-width: 28rem; }
    .ui-btn--compact { padding: 8px 12px; width: fit-content; }
    .ui-btn--ghost { background: transparent; color: #eafffb; }
    .ui-btn--ghost:hover:not(:disabled) { background: rgba(255,255,255,0.08); border-color: rgba(255,255,255,0.26); }
    .profile-search__form { display:grid; gap:12px; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); align-items:end; }
    .profile-table { margin-top: 12px; border: 1px solid rgba(255,255,255,0.12); border-radius: 10px; overflow:hidden; }
    .profile-table__row { display:grid; grid-template-columns: 64px 1.2fr 1fr 0.8fr auto; gap:12px; padding:10px 12px; align-items:center; border-top: 1px solid rgba(255,255,255,0.08); }
    .profile-table__row--search { grid-template-columns: 64px 1.2fr 1fr 0.8fr auto; }
    .profile-table__row--contact { grid-template-columns: 64px 1.2fr 1fr 0.8fr; }
    .profile-table__avatar-cell { display:flex; justify-content:center; }
    .profile-table__row--header { background: rgba(255,255,255,0.05); font-weight: 600; border-top: none; }
    .chart-empty { margin-top: 12px; padding: 14px; border: 1px dashed rgba(255,255,255,0.2); border-radius: 10px; color: rgba(245,246,247,0.75); }
    .profile-hero h1, .profile-search h2, .profile-contacts h2 { margin-top: 0; }
    `
  ]
})
export class ProfileComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly http = inject(HttpClient);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly translation = inject(TranslationService);
  private readonly notification = inject(NotificationService);

  email = '';
  name = '';
  phone = '';
  language: AppLanguage = 'hu';
  picture: string | null = null;
  searchEmail = '';
  searchPhone = '';
  searchResults: any[] = [];
  contacts: any[] = [];

  ngOnInit(): void {
    this.loadFromToken();
    this.loadFromServerProfile();
    this.loadContacts();
  }

  private loadFromToken(): void {
    const token = this.auth.getAccessToken();
    if (!token) return;

    try {
      const parts = token.split('.');
      if (parts.length < 2) return;
      const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
      if (payload?.email) this.email = String(payload.email);
      if (payload?.name && !localStorage.getItem('profileName')) this.name = String(payload.name);
    } catch (e) {
      // ignore
    }
  }

  private loadFromServerProfile(): void {
    this.http.get<any>('/api/profile', { withCredentials: true }).subscribe({
      next: (res: any) => {
        if (res?.email) this.email = res.email;
        if (res?.foreName) this.name = res.foreName;
        if (res?.phoneNumber) this.phone = res.phoneNumber;
        if (res?.profilePicture) this.picture = res.profilePicture;
        if (res?.language === 'en' || res?.language === 'hu') {
          this.language = res.language;
          this.translation.setLanguage(res.language);
        } else {
          this.language = 'hu';
          this.translation.setLanguage('hu');
        }
        this.cdr.detectChanges();
      },
      error: () => {
        // fallback to token/localstorage
        const storedName = localStorage.getItem('profileName');
        if (storedName) this.name = storedName;
        const storedPic = localStorage.getItem('profilePicture');
        if (storedPic) this.picture = storedPic;
        this.cdr.detectChanges();
      }
    });
  }

  private loadContacts(): void {
    this.http.get<any[]>('/api/contacts', { withCredentials: true }).subscribe({
      next: (res: any[]) => {
        this.contacts = res ?? [];
        this.cdr.detectChanges();
      },
      error: () => {
        this.contacts = [];
        this.cdr.detectChanges();
      }
    });
  }

  onFileChange(event: Event): void {
    const input = event.target as HTMLInputElement | null;
    if (!input || !input.files || input.files.length === 0) return;
    const file = input.files[0];
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string | ArrayBuffer | null;
      if (typeof result === 'string') {
        // send to server
        this.http.put('/api/profile/picture', { pictureBase64: result }, { withCredentials: true })
          .subscribe(
            () => {
              this.picture = result;
              this.cdr.detectChanges();
            },
            () => {
              // fallback to local storage
              try { localStorage.setItem('profilePicture', result); } catch (e) {}
              this.picture = result;
              this.cdr.detectChanges();
            }
          );
      }
    };
    reader.readAsDataURL(file);
  }

  saveProfile(): void {
    const n = this.name;
    const p = this.phone;
    const lang: AppLanguage = this.language === 'en' ? 'en' : 'hu';
    this.http.put('/api/profile', { name: n, phoneNumber: p, language: lang }, { withCredentials: true }).subscribe({
      next: () => {
        localStorage.setItem('profileName', n);
        this.translation.setLanguage(lang);
        this.notification.show('PROFILE.SAVE_SUCCESS', 'success');
        this.cdr.detectChanges();
      },
      error: () => {
        localStorage.setItem('profileName', n);
        this.notification.show('PROFILE.SAVE_ERROR', 'error');
        this.cdr.detectChanges();
      }
    });
  }

  clearPicture(): void {
    this.http.put('/api/profile/picture', { pictureBase64: null }, { withCredentials: true }).subscribe({
      next: () => {
        this.picture = null;
        this.cdr.detectChanges();
      },
      error: () => {
        localStorage.removeItem('profilePicture');
        this.picture = null;
        this.cdr.detectChanges();
      }
    });
  }

  searchUsers(): void {
    const e = this.searchEmail;
    const p = this.searchPhone;
    const params: string[] = [];
    if (e) params.push(`email=${encodeURIComponent(e)}`);
    if (p) params.push(`phone=${encodeURIComponent(p)}`);
    const qs = params.length ? `?${params.join('&')}` : '';
    this.http.get<any[]>(`/api/users/search${qs}`, { withCredentials: true }).subscribe({
      next: (res: any[]) => {
        this.searchResults = res ?? [];
        this.cdr.detectChanges();
      },
      error: () => {
        this.searchResults = [];
        this.cdr.detectChanges();
      }
    });
  }

  addContact(user: any): void {
    const payload = {
      contactEmail: user.email,
      contactName: [user.foreName, user.surName].filter(Boolean).join(' ').trim() || user.name || null,
      contactPhone: user.phoneNumber || null,
      // send the raw base64/string to the backend (not the SafeUrl)
      contactPicture: this.rawAvatar(user)
    };
    this.http.post('/api/contacts', payload, { withCredentials: true }).subscribe({
      next: () => this.loadContacts(),
      error: () => {}
    });
  }

  rawAvatar(entity: any): string | null {
    const value = entity?.profilePicture ?? entity?.picture ?? entity?.contactPicture ?? null;
    if (typeof value !== 'string') return null;
    const normalized = value.replace(/\s+/g, '').trim();
    if (!normalized) return null;
    // if it already looks like a data URL, return as-is, otherwise return raw base64
    return normalized.startsWith('data:image/') ? normalized : normalized;
  }

  avatarSrc(entity: any): SafeUrl | string | null {
    const value = entity?.profilePicture ?? entity?.picture ?? entity?.contactPicture ?? null;
    if (typeof value !== 'string') return null;
    const normalized = value.replace(/\s+/g, '').trim();
    if (!normalized) return null;

    const url = normalized.startsWith('data:image/')
      ? normalized
      : `data:image/png;base64,${normalized}`;

    return this.sanitizer.bypassSecurityTrustUrl(url);
  }

  initials(firstName: string | null | undefined, lastName: string | null | undefined): string {
    const first = (firstName ?? '').trim();
    const last = (lastName ?? '').trim();

    if (first && last) {
      return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase();
    }

    const fullName = first || last;
    if (!fullName) return '?';

    const parts = fullName.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
    }

    const cleaned = fullName.replace(/[^\p{L}\p{N}]/gu, '');
    if (cleaned.length >= 2) {
      return cleaned.slice(0, 2).toUpperCase();
    }

    return cleaned.charAt(0).toUpperCase() || '?';
  }
}
















