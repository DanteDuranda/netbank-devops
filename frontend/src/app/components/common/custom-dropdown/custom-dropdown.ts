import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnInit,
  OnChanges,
  SimpleChanges,
  HostListener,
  ElementRef,
  signal,
  inject,
  forwardRef,
  ViewChild
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

export interface DropdownOption {
  label: string;
  value: string;
}

@Component({
  selector: 'app-custom-dropdown',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './custom-dropdown.html',
  styleUrl: './custom-dropdown.scss',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => CustomDropdownComponent),
      multi: true
    }
  ]
})
export class CustomDropdownComponent implements ControlValueAccessor, OnInit, OnChanges {
  @Input() options: DropdownOption[] = [];
  @Input() placeholder = 'Select an option';
  @Input() disabled = false;
  @Output() selectionChange = new EventEmitter<string>();

  @ViewChild('trigger') triggerButton: ElementRef | null = null;
  @ViewChild('listbox') listboxElement: ElementRef | null = null;

  isOpen = signal(false);
  selectedValue = signal<string>('');
  selectedLabel = signal<string>('');
  focusedIndex = signal<number>(-1);

  private elementRef = inject(ElementRef);
  private onChange: (value: string) => void = () => {};
  private onTouched: () => void = () => {};

  ngOnInit(): void {
    this.updateLabel();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['options'] || changes['placeholder']) {
      this.updateLabel();
    }
  }

  toggleDropdown(): void {
    if (!this.disabled) {
      const newOpenState = !this.isOpen();
      this.isOpen.set(newOpenState);
      this.focusedIndex.set(-1);
      if (newOpenState) {
        setTimeout(() => this.triggerButton?.nativeElement.focus());
      }
    }
  }

  onTriggerClick(event: MouseEvent): void {
    event.stopPropagation();
    this.toggleDropdown();
  }

  onOptionMouseDown(event: MouseEvent, option: DropdownOption): void {
    event.preventDefault();
    event.stopPropagation();
    this.selectOption(option);
  }

  selectOption(option: DropdownOption): void {
    this.selectedValue.set(option.value);
    this.selectedLabel.set(option.label);
    this.isOpen.set(false);
    this.focusedIndex.set(-1);
    this.onChange(option.value);
    this.onTouched();
    this.selectionChange.emit(option.value);
    setTimeout(() => this.triggerButton?.nativeElement.focus());
  }

  private updateLabel(): void {
    const selected = this.options.find(opt => opt.value === this.selectedValue());
    this.selectedLabel.set(selected?.label ?? this.placeholder);
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.elementRef.nativeElement.contains(event.target)) {
      this.isOpen.set(false);
      this.focusedIndex.set(-1);
    }
  }

  @HostListener('keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    if (!this.isOpen()) {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        this.toggleDropdown();
      }
      return;
    }

    switch (event.key) {
      case 'Escape':
        event.preventDefault();
        this.isOpen.set(false);
        this.focusedIndex.set(-1);
        this.triggerButton?.nativeElement.focus();
        break;
      case 'ArrowDown':
        event.preventDefault();
        this.focusNextOption(1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        this.focusNextOption(-1);
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        if (this.focusedIndex() >= 0 && this.options[this.focusedIndex()]) {
          this.selectOption(this.options[this.focusedIndex()]);
        }
        break;
    }
  }

  private focusNextOption(direction: number): void {
    let nextIndex = this.focusedIndex() + direction;

    if (nextIndex < 0) {
      nextIndex = this.options.length - 1;
    } else if (nextIndex >= this.options.length) {
      nextIndex = 0;
    }

    this.focusedIndex.set(nextIndex);
    this.scrollToFocused();
  }

  private scrollToFocused(): void {
    setTimeout(() => {
      const focusedElement = this.listboxElement?.nativeElement.querySelector(
        `[data-index="${this.focusedIndex()}"]`
      );
      if (focusedElement) {
        focusedElement.scrollIntoView({ block: 'nearest' });
      }
    });
  }

  // ControlValueAccessor implementation
  writeValue(value: string | number | null | undefined): void {
    this.selectedValue.set(value == null ? '' : String(value));
    this.updateLabel();
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled = isDisabled;
  }
}

