import { Component, Input, OnInit } from '@angular/core';
import {NgClass, NgIf, NgStyle} from '@angular/common';
import {Router} from '@angular/router';

@Component({
  selector: 'app-dashboardcard',
  imports: [NgClass, NgIf, NgStyle],
  templateUrl: './dashboardcard.html',
  styleUrl: './dashboardcard.scss',
  standalone: true
})
export class Dashboardcard implements OnInit {
  @Input() separator: string = '';
  @Input() title: string = '';
  @Input() subtitle: string = '';
  @Input() tileClass: string = 'tile-white';

  @Input() cornerIconSvg: string = ''; // e.g. 'assets/icons/report.svg'
  @Input() cornerIconAlt: string = 'card icon';

  @Input() bgImage: string = '';

  @Input() navigateTo: string = '';

  constructor(private router: Router) {}

  navigate() {
    if (this.navigateTo && this.navigateTo.trim().length > 0) {
      this.router.navigate([this.navigateTo]);
    }
  }

  ngOnInit() {
    if (this.separator.length === 0)
      this.separator = this.generateSeparator();
  }

  private generateSeparator(): string {
    const chars = ['𝄃', '𝄂', '𝄀', '𝄁'];
    let result = '';

    for (let i = 0; i < this.title.length; i++) {
      const randomChar = chars[Math.floor(Math.random() * chars.length)];
      result += randomChar;
    }

    return result;
  }
}
