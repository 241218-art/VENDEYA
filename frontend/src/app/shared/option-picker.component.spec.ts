import { TestBed } from '@angular/core/testing';
import { afterEach } from 'vitest';
import { OptionPickerComponent } from './option-picker.component';

describe('OptionPickerComponent', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
  });

  it('generates unique option ids for each picker instance', async () => {
    await TestBed.configureTestingModule({ imports: [OptionPickerComponent] }).compileComponents();
    const first = TestBed.createComponent(OptionPickerComponent);
    const second = TestBed.createComponent(OptionPickerComponent);

    expect(first.componentInstance.optionId(0)).not.toBe(second.componentInstance.optionId(0));

    first.destroy();
    second.destroy();
  });

  it('opens the list and emits a selected option', async () => {
    await TestBed.configureTestingModule({ imports: [OptionPickerComponent] }).compileComponents();
    const fixture = TestBed.createComponent(OptionPickerComponent);
    const component = fixture.componentInstance;
    const changed = vi.fn();
    component.options = [
      { value: 1, label: 'Efectivo' },
      { value: 2, label: 'Transferencia' },
      { value: 3, label: 'Deshabilitado', disabled: true }
    ];
    component.writeValue(1);
    component.registerOnChange(changed);
    fixture.detectChanges();

    fixture.nativeElement.querySelector('.option-picker-trigger').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('[role="option"]')).toHaveLength(3);
    expect(component.selectedItem?.label).toBe('Efectivo');

    fixture.nativeElement.querySelectorAll('.option-picker-option')[1].click();
    fixture.detectChanges();
    expect(changed).toHaveBeenCalledWith(2);
    expect(component.selectedItem?.label).toBe('Transferencia');
    expect(component.open).toBe(false);
    fixture.destroy();
  });

  it('filters searchable options and closes on Escape or when disabled', async () => {
    await TestBed.configureTestingModule({ imports: [OptionPickerComponent] }).compileComponents();
    const fixture = TestBed.createComponent(OptionPickerComponent);
    const component = fixture.componentInstance;
    component.searchable = true;
    component.options = [
      { value: 1, label: 'Yape', description: 'Pago digital' },
      { value: 2, label: 'Efectivo' }
    ];
    fixture.detectChanges();

    const trigger = fixture.nativeElement.querySelector('.option-picker-trigger') as HTMLButtonElement;
    trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    fixture.detectChanges();
    const search = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    search.value = 'digital';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(component.filteredItems.map((item) => item.label)).toEqual(['Yape']);

    fixture.nativeElement.querySelector('[role="listbox"]')
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect(component.open).toBe(false);

    component.toggle();
    component.setDisabledState(true);
    fixture.detectChanges();
    expect(component.open).toBe(false);
    expect(component.disabled).toBe(true);
    fixture.destroy();
  });

  it('wraps keyboard navigation and ignores disabled options', async () => {
    await TestBed.configureTestingModule({ imports: [OptionPickerComponent] }).compileComponents();
    const fixture = TestBed.createComponent(OptionPickerComponent);
    const component = fixture.componentInstance;
    const changed = vi.fn();
    component.options = [
      { value: 1, label: 'Yape' },
      { value: 2, label: 'Plin' },
      { value: 3, label: 'No disponible', disabled: true }
    ];
    component.registerOnChange(changed);
    fixture.detectChanges();
    vi.spyOn(document, 'getElementById').mockReturnValue(null);

    const trigger = fixture.nativeElement.querySelector('.option-picker-trigger') as HTMLButtonElement;
    trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect(component.open).toBe(true);
    expect(component.activeIndex).toBe(0);

    const menu = fixture.nativeElement.querySelector('[role="listbox"]') as HTMLElement;
    menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }));
    expect(component.activeIndex).toBe(2);
    menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
    expect(component.activeIndex).toBe(0);

    component.select(component.options[2]);
    expect(changed).not.toHaveBeenCalled();
    expect(component.open).toBe(true);
    expect(component.activeOptionId).toBe(component.optionId(0));
    component.activeIndex = 5;
    expect(component.activeOptionId).toBeNull();
    fixture.destroy();
  });

  it('positions camera pickers above the trigger and closes on viewport changes', async () => {
    await TestBed.configureTestingModule({ imports: [OptionPickerComponent] }).compileComponents();
    const fixture = TestBed.createComponent(OptionPickerComponent);
    const component = fixture.componentInstance;
    component.icon = 'camera';
    fixture.detectChanges();
    const trigger = fixture.nativeElement.querySelector('.option-picker-trigger') as HTMLButtonElement;
    vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue({
      width: 80,
      left: 320,
      right: 400,
      top: 700,
      bottom: 730,
      height: 30,
      x: 320,
      y: 700,
      toJSON: () => ({})
    });
    const originalWidth = window.innerWidth;
    const originalHeight = window.innerHeight;
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 360 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 });

    component.show();

    expect(component.menuWidth).toBe(240);
    expect(component.menuLeft).toBe(108);
    expect(component.openAbove).toBe(true);
    expect(component.menuTop).toBe(363);
    component.onViewportResize();
    expect(component.open).toBe(false);
    component.show();
    component.onViewportScroll();
    expect(component.open).toBe(false);
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: originalWidth });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: originalHeight });
    fixture.destroy();
  });

  it('closes on an outside pointer and handles a search with no matches', async () => {
    await TestBed.configureTestingModule({ imports: [OptionPickerComponent] }).compileComponents();
    const fixture = TestBed.createComponent(OptionPickerComponent);
    const component = fixture.componentInstance;
    component.searchable = true;
    component.options = [{ value: 1, label: 'Yape' }];
    fixture.detectChanges();
    component.show();
    fixture.detectChanges();
    expect(component.open).toBe(true);
    const inputEvent = new Event('input');
    Object.defineProperty(inputEvent, 'target', { value: { value: 'missing' } });
    component.setQuery(inputEvent);
    fixture.detectChanges();
    expect(component.filteredItems).toEqual([]);

    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(component.open).toBe(false);
    fixture.destroy();
  });
});
