import { CommonModule } from '@angular/common';
import { Component, ElementRef, HostListener, Input, ViewChild, forwardRef } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

let optionPickerInstanceSequence = 0;

export interface OptionPickerItem {
  value: string | number | null;
  label: string;
  description?: string;
  disabled?: boolean;
}

@Component({
  selector: 'app-option-picker',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="option-picker" [class.is-open]="open" [class.is-disabled]="disabled">
      <button #trigger class="option-picker-trigger" type="button" [disabled]="disabled"
        [attr.name]="name || null" [attr.aria-label]="ariaLabel || null" aria-haspopup="listbox"
        [attr.aria-expanded]="open" (click)="toggle()" (keydown)="onTriggerKeydown($event)">
        @if (icon === 'camera') { <svg class="option-picker-leading-icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.6 9A7 7 0 0 1 17 6l3 6M18.4 15A7 7 0 0 1 7 18l-3-6"/></svg> }
        <span class="option-picker-value" [class.is-placeholder]="!selectedItem">{{ selectedItem?.label || placeholder }}</span>
        <svg class="option-picker-chevron" aria-hidden="true" viewBox="0 0 20 20"><path d="m5 7.5 5 5 5-5"/></svg>
      </button>
      @if (open) {
        <div #optionMenu class="option-picker-menu" [class.is-above]="openAbove" [style.left.px]="menuLeft" [style.top.px]="menuTop"
          [style.width.px]="menuWidth" [style.max-height.px]="menuMaxHeight" role="listbox" tabindex="-1" [attr.aria-label]="ariaLabel || placeholder"
          [attr.aria-activedescendant]="activeOptionId" (keydown)="onMenuKeydown($event)">
          @if (searchable) {
            <label class="option-picker-search">
              <span class="sr-only">{{ searchLabel }}</span>
              <svg aria-hidden="true" viewBox="0 0 20 20"><circle cx="8.5" cy="8.5" r="5.5"/><path d="m13 13 4 4"/></svg>
              <input #searchInput type="search" [value]="query" [placeholder]="searchPlaceholder"
                (input)="setQuery($event)" (keydown)="onSearchKeydown($event)" autocomplete="off">
            </label>
          }
          <div class="option-picker-options">
            @for (item of filteredItems; track item.value; let index = $index) {
              <button class="option-picker-option" type="button" role="option"
                [id]="optionId(index)" [attr.aria-selected]="isSelected(item)"
                [class.is-selected]="isSelected(item)" [disabled]="item.disabled"
                (mouseenter)="activeIndex = index" (click)="select(item)">
                <span class="option-picker-option-copy"><strong>{{ item.label }}</strong>
                  @if (item.description) { <small>{{ item.description }}</small> }
                </span>
                @if (isSelected(item)) { <svg class="option-picker-check" aria-hidden="true" viewBox="0 0 20 20"><path d="m4 10 4 4 8-8"/></svg> }
              </button>
            } @empty {
              <p class="option-picker-empty">No se encontraron opciones.</p>
            }
          </div>
        </div>
      }
    </div>
  `,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => OptionPickerComponent), multi: true }]
})
export class OptionPickerComponent implements ControlValueAccessor {
  @Input() options: OptionPickerItem[] = [];
  @Input() placeholder = 'Seleccionar';
  @Input() ariaLabel = '';
  @Input() icon = '';
  @Input() name = '';
  @Input() searchable = false;
  @Input() searchLabel = 'Buscar opciones';
  @Input() searchPlaceholder = 'Escribe para filtrar...';
  @Input() disabled = false;
  @Input() openAbove = false;
  @ViewChild('trigger') private trigger?: ElementRef<HTMLButtonElement>;
  @ViewChild('searchInput') private searchInput?: ElementRef<HTMLInputElement>;
  @ViewChild('optionMenu') private optionMenu?: ElementRef<HTMLDivElement>;
  open = false;
  query = '';
  activeIndex = 0;
  menuLeft = 12;
  menuTop = 12;
  menuWidth = 280;
  menuMaxHeight = 300;
  private value: OptionPickerItem['value'] = null;
  private onChange: (value: OptionPickerItem['value']) => void = () => undefined;
  private onTouched: () => void = () => undefined;
  private uid = `option-picker-${++optionPickerInstanceSequence}`;

  get filteredItems(): OptionPickerItem[] {
    const query = this.query.trim().toLocaleLowerCase('es');
    return !query ? this.options : this.options.filter((item) =>
      `${item.label} ${item.description ?? ''}`.toLocaleLowerCase('es').includes(query));
  }
  get selectedItem(): OptionPickerItem | undefined { return this.options.find((item) => item.value === this.value); }
  get activeOptionId(): string | null { return this.filteredItems[this.activeIndex] ? this.optionId(this.activeIndex) : null; }
  optionId(index: number): string { return `${this.uid}-option-${index}`; }
  isSelected(item: OptionPickerItem): boolean { return item.value === this.value; }
  writeValue(value: OptionPickerItem['value']): void { this.value = value; }
  registerOnChange(fn: (value: OptionPickerItem['value']) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }
  setDisabledState(disabled: boolean): void { this.disabled = disabled; if (disabled) this.close(); }
  toggle(): void { if (this.disabled) return; this.open ? this.close() : this.show(); }
  show(): void {
    this.open = true;
    this.query = '';
    this.activeIndex = Math.max(0, this.filteredItems.findIndex((item) => this.isSelected(item)));
    const triggerRect = this.trigger?.nativeElement.getBoundingClientRect();
    if (triggerRect) {
      const viewportMargin = 12;
      this.menuWidth = Math.min(Math.max(triggerRect.width, this.icon === 'camera' ? 240 : 0), window.innerWidth - viewportMargin * 2);
      const desiredMaxHeight = Math.min(330, Math.max(150, window.innerHeight * 0.42));
      this.menuLeft = this.icon === 'camera'
        ? Math.max(viewportMargin, Math.min(triggerRect.right - this.menuWidth, window.innerWidth - this.menuWidth - viewportMargin))
        : Math.max(viewportMargin, Math.min(triggerRect.left, window.innerWidth - this.menuWidth - viewportMargin));
      const below = window.innerHeight - triggerRect.bottom - 8;
      const above = triggerRect.top - 8;
      this.openAbove = below < Math.min(desiredMaxHeight, 250) && above > below;
      this.menuMaxHeight = Math.min(desiredMaxHeight, Math.max(120, this.openAbove ? above : below));
      this.menuTop = this.openAbove
        ? Math.max(viewportMargin, triggerRect.top - this.menuMaxHeight - 7)
        : Math.min(triggerRect.bottom + 7, window.innerHeight - this.menuMaxHeight - viewportMargin);
    }
    const focusSearch = this.searchable && typeof matchMedia === 'function' && matchMedia('(hover: hover) and (pointer: fine)').matches;
    setTimeout(() => (focusSearch ? this.searchInput?.nativeElement : this.optionMenu?.nativeElement)?.focus({ preventScroll: true }), 0);
  }
  close(): void { this.open = false; this.query = ''; this.onTouched(); }
  select(item: OptionPickerItem): void {
    if (item.disabled) return;
    this.value = item.value;
    this.onChange(item.value);
    this.close();
    this.trigger?.nativeElement.focus({ preventScroll: true });
  }
  setQuery(event: Event): void { this.query = (event.target as HTMLInputElement).value; this.activeIndex = 0; }
  onTriggerKeydown(event: KeyboardEvent): void {
    if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') { event.preventDefault(); if (!this.open) this.show(); else this.moveActive(1); }
    if (event.key === 'ArrowUp') { event.preventDefault(); if (!this.open) this.show(); else this.moveActive(-1); }
  }
  onMenuKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') { event.preventDefault(); this.close(); this.trigger?.nativeElement.focus(); }
    else if (event.key === 'ArrowDown') { event.preventDefault(); this.moveActive(1); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); this.moveActive(-1); }
    else if (event.key === 'Enter') { event.preventDefault(); const item = this.filteredItems[this.activeIndex]; if (item) this.select(item); }
  }
  onSearchKeydown(event: KeyboardEvent): void { if (event.key === 'ArrowDown' || event.key === 'ArrowUp') this.onMenuKeydown(event); }
  @HostListener('document:pointerdown', ['$event']) onOutsidePointer(event: PointerEvent): void {
    if (this.open && !this.elementRef.nativeElement.contains(event.target as Node)) this.close();
  }
  @HostListener('window:resize') onViewportResize(): void { if (this.open) this.close(); }
  @HostListener('window:scroll') onViewportScroll(): void { if (this.open) this.close(); }
  private moveActive(delta: number): void {
    const length = this.filteredItems.length;
    if (!length) return;
    this.activeIndex = (this.activeIndex + delta + length) % length;
    setTimeout(() => document.getElementById(this.optionId(this.activeIndex))?.scrollIntoView({ block: 'nearest' }), 0);
  }
  constructor(private readonly elementRef: ElementRef<HTMLElement>) {}
}
