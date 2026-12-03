import { getBillCategory, getBillDescriptionPopup } from './billing-category';

describe('getBillCategory', () => {
  it('uses the saved category when available', () => {
    expect(getBillCategory('Internet Fees', 'Utilities · Room 201')).toBe('Internet Fees');
  });

  it('classifies legacy rent and utility descriptions', () => {
    expect(getBillCategory(undefined, '1 month advance rent')).toBe('Rent');
    expect(getBillCategory(undefined, 'Utilities · Room 2')).toBe('Utilities');
  });

  it('classifies internet fees and penalties from their descriptions', () => {
    expect(getBillCategory(undefined, 'Monthly Wi-Fi fee')).toBe('Internet Fees');
    expect(getBillCategory(undefined, 'Late payment penalty')).toBe('Penalties');
  });

  it('defaults unrecognized descriptions to additional charges', () => {
    expect(getBillCategory(undefined, 'Door key replacement')).toBe('Additional Charges');
  });
});

describe('getBillDescriptionPopup', () => {
  it('strips the stored category prefix from a charge description', () => {
    expect(getBillDescriptionPopup('Additional Charges', 'Additional Charges · Door key replacement'))
      .toEqual({
        category: 'Additional Charges',
        description: 'Door key replacement'
      });
  });

  it('only creates a popup for penalties or additional charges with a description', () => {
    expect(getBillDescriptionPopup('Penalties', 'Penalties')).toBeNull();
    expect(getBillDescriptionPopup('Utilities', 'Water bill')).toBeNull();
  });
});
import {
  displayedOverdueSurcharge,
  effectiveBillBalanceDue,
  effectiveBillTotalDue,
  isOverdueSurchargeEligibleCategory,
  normalizeOverdueSurchargeAmount,
  shouldApplyOverdueSurcharge
} from './billing-category';

describe('overdue surcharge helpers', () => {
  it('normalizes surcharge amounts to zero or positive rounded values', () => {
    expect(normalizeOverdueSurchargeAmount(undefined)).toBe(0);
    expect(normalizeOverdueSurchargeAmount(-5)).toBe(0);
    expect(normalizeOverdueSurchargeAmount('100.456')).toBe(100.46);
  });

  it('does not apply surcharge before the due date', () => {
    const bill = {
      category: 'Internet Fees',
      amount: 1000,
      amountPaid: 0,
      balanceDue: 1000,
      dueDate: '2026-11-30',
      overdueSurcharge: 100,
      status: 'Unpaid'
    };
    expect(shouldApplyOverdueSurcharge(bill, '2026-11-30')).toBeFalse();
    expect(displayedOverdueSurcharge(bill, '2026-11-30')).toBe(0);
    expect(effectiveBillTotalDue(bill, '2026-11-30')).toBe(1000);
    expect(effectiveBillBalanceDue(bill, '2026-11-30')).toBe(1000);
  });

  it('applies the configured surcharge after the due date for unpaid eligible bills', () => {
    const bill = {
      category: 'Internet Fees',
      amount: 1000,
      amountPaid: 0,
      balanceDue: 1000,
      dueDate: '2026-11-30',
      overdueSurcharge: 100,
      status: 'Unpaid'
    };
    expect(shouldApplyOverdueSurcharge(bill, '2026-12-01')).toBeTrue();
    expect(displayedOverdueSurcharge(bill, '2026-12-01')).toBe(100);
    expect(effectiveBillTotalDue(bill, '2026-12-01')).toBe(1100);
    expect(effectiveBillBalanceDue(bill, '2026-12-01')).toBe(1100);
  });

  it('does not apply surcharge to paid bills even after the due date', () => {
    const bill = {
      category: 'Internet Fees',
      amount: 1000,
      amountPaid: 1000,
      balanceDue: 0,
      dueDate: '2026-11-30',
      overdueSurcharge: 100,
      status: 'Paid'
    };
    expect(shouldApplyOverdueSurcharge(bill, '2026-12-15')).toBeFalse();
    expect(effectiveBillBalanceDue(bill, '2026-12-15')).toBe(0);
  });

  it('does not apply surcharge when surcharge is zero', () => {
    const bill = {
      category: 'Internet Fees',
      amount: 1000,
      amountPaid: 0,
      balanceDue: 1000,
      dueDate: '2026-11-30',
      overdueSurcharge: 0,
      status: 'Overdue'
    };
    expect(shouldApplyOverdueSurcharge(bill, '2026-12-15')).toBeFalse();
    expect(effectiveBillTotalDue(bill, '2026-12-15')).toBe(1000);
  });

  it('excludes only Penalties from overdue surcharge eligibility and includes Utilities', () => {
    expect(isOverdueSurchargeEligibleCategory('Utilities')).toBeTrue();
    expect(isOverdueSurchargeEligibleCategory('Penalties')).toBeFalse();
    expect(isOverdueSurchargeEligibleCategory('Internet Fees')).toBeTrue();
    expect(isOverdueSurchargeEligibleCategory('Additional Charges')).toBeTrue();
    expect(isOverdueSurchargeEligibleCategory('Rent')).toBeTrue();

    const base = {
      amount: 1000,
      amountPaid: 0,
      balanceDue: 1000,
      dueDate: '2026-11-30',
      overdueSurcharge: 100,
      status: 'Overdue'
    };
    expect(shouldApplyOverdueSurcharge({ ...base, category: 'Utilities' }, '2026-12-15')).toBeTrue();
    expect(effectiveBillTotalDue({ ...base, category: 'Utilities' }, '2026-12-15')).toBe(1100);
    expect(effectiveBillBalanceDue({ ...base, category: 'Utilities' }, '2026-12-15')).toBe(1100);
    expect(shouldApplyOverdueSurcharge({ ...base, category: 'Penalties' }, '2026-12-15')).toBeFalse();
  });

  it('treats existing bills without a surcharge field as zero surcharge', () => {
    const bill = {
      category: 'Rent',
      amount: 5000,
      amountPaid: 1000,
      balanceDue: 4000,
      dueDate: '2026-11-30',
      status: 'Partially Paid'
    };
    expect(normalizeOverdueSurchargeAmount((bill as { overdueSurcharge?: number }).overdueSurcharge)).toBe(0);
    expect(effectiveBillTotalDue(bill, '2026-12-15')).toBe(5000);
    expect(effectiveBillBalanceDue(bill, '2026-12-15')).toBe(4000);
  });

  it('calculates remaining balance correctly for partially paid overdue bills', () => {
    const bill = {
      category: 'Internet Fees',
      amount: 1000,
      amountPaid: 400,
      balanceDue: 600,
      dueDate: '2026-11-30',
      overdueSurcharge: 100,
      status: 'Partially Paid'
    };
    expect(effectiveBillTotalDue(bill, '2026-12-01')).toBe(1100);
    expect(effectiveBillBalanceDue(bill, '2026-12-01')).toBe(700);
  });

  it('does not duplicate surcharge across repeated effective-balance calculations', () => {
    const bill = {
      category: 'Internet Fees',
      amount: 1000,
      amountPaid: 0,
      balanceDue: 1000,
      dueDate: '2026-11-30',
      overdueSurcharge: 100,
      status: 'Overdue'
    };
    const appliedBill = {
      ...bill,
      balanceDue: 1100,
      overdueSurchargeApplied: true
    };
    expect(effectiveBillBalanceDue(bill, '2026-12-10')).toBe(1100);
    expect(effectiveBillBalanceDue(bill, '2026-12-10')).toBe(1100);
    expect(effectiveBillBalanceDue(appliedBill, '2026-12-10')).toBe(1100);
    expect(effectiveBillTotalDue(appliedBill, '2026-12-10')).toBe(1100);
  });
});
