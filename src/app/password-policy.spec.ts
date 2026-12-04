import { FormControl } from '@angular/forms';
import {
  evaluatePasswordRequirements,
  isPasswordCompliant,
  passwordPolicyValidator
} from './password-policy';

describe('password-policy', () => {
  it('flags missing length, uppercase, lowercase, number, and special character', () => {
    expect(isPasswordCompliant('short')).toBeFalse();
    expect(isPasswordCompliant('alllowercase1!')).toBeFalse();
    expect(isPasswordCompliant('ALLUPPERCASE1!')).toBeFalse();
    expect(isPasswordCompliant('NoNumberHere!')).toBeFalse();
    expect(isPasswordCompliant('NoSpecialChar1')).toBeFalse();
  });

  it('accepts strong passwords meeting all five requirements', () => {
    expect(isPasswordCompliant('Malidom2026!')).toBeTrue();
    const checks = evaluatePasswordRequirements('Malidom2026!');
    expect(checks.every((rule) => rule.met)).toBeTrue();
  });

  it('validates Angular form controls with passwordPolicyValidator', () => {
    const control = new FormControl('weakpass', passwordPolicyValidator());
    expect(control.invalid).toBeTrue();
    expect(control.errors?.['passwordPolicy']).toEqual(['uppercase', 'number', 'special']);

    control.setValue('StrongPass9#');
    expect(control.valid).toBeTrue();
  });
});
