import { TestBed } from '@angular/core/testing';
import { OptionPickerComponent } from './option-picker.component';

describe('OptionPickerComponent', () => {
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
});
