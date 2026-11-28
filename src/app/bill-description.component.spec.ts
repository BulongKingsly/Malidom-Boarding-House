import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BillDescriptionComponent } from './bill-description.component';

describe('BillDescriptionComponent', () => {
  let fixture: ComponentFixture<BillDescriptionComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BillDescriptionComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(BillDescriptionComponent);
    fixture.componentRef.setInput('category', 'Penalties');
    fixture.componentRef.setInput('description', 'Late payment fee');
    fixture.detectChanges();
  });

  it('opens the description and closes it from the dialog', () => {
    const trigger = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    expect(trigger.textContent.trim()).toBe('Penalties');
    trigger.click();
    fixture.detectChanges();

    const dialog = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
    expect(dialog.open).toBeTrue();
    const dialogBounds = dialog.getBoundingClientRect();
    expect(dialogBounds.left + dialogBounds.width / 2)
      .toBeCloseTo(document.documentElement.clientWidth / 2, 0);
    expect(dialogBounds.top + dialogBounds.height / 2)
      .toBeCloseTo(document.documentElement.clientHeight / 2, 0);
    expect(fixture.nativeElement.textContent).toContain('Late payment fee');

    const closeButton = fixture.nativeElement.querySelector('.close-button') as HTMLButtonElement;
    closeButton.click();
    fixture.detectChanges();

    expect(dialog.open).toBeFalse();
  });

  it('closes the description when the backdrop is clicked', () => {
    const trigger = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    trigger.click();
    fixture.detectChanges();

    const dialog = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
    dialog.click();
    fixture.detectChanges();

    expect(dialog.open).toBeFalse();
  });

  it('renders the peso sign for the bill amount breakdown', () => {
    fixture.componentRef.setInput('originalAmount', 300);
    fixture.componentRef.setInput('overdueSurcharge', 0);
    fixture.componentRef.setInput('totalAmountDue', 300);
    fixture.componentRef.setInput('balanceDue', 300);
    fixture.detectChanges();

    const trigger = fixture.nativeElement.querySelector(
      '.description-trigger'
    ) as HTMLButtonElement;
    trigger.click();
    fixture.detectChanges();

    const amounts = fixture.nativeElement.querySelector(
      '.description-amounts'
    ) as HTMLElement;
    expect(Array.from(amounts.querySelectorAll('strong')).map((value) => value.textContent?.trim()))
      .toEqual(['₱300.00', '₱0.00', '₱300.00', '₱300.00']);
    expect(amounts.textContent).not.toContain('?');
  });
});
