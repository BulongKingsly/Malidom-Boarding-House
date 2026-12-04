import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 4096;

export interface PasswordRequirementCheck {
  id: 'minLength' | 'uppercase' | 'lowercase' | 'number' | 'special';
  label: string;
  met: boolean;
}

export function evaluatePasswordRequirements(password: string): PasswordRequirementCheck[] {
  const value = password ?? '';
  return [
    {
      id: 'minLength',
      label: `At least ${PASSWORD_MIN_LENGTH} characters`,
      met: value.length >= PASSWORD_MIN_LENGTH && value.length <= PASSWORD_MAX_LENGTH
    },
    {
      id: 'uppercase',
      label: 'At least 1 uppercase letter (A–Z)',
      met: /[A-Z]/.test(value)
    },
    {
      id: 'lowercase',
      label: 'At least 1 lowercase letter (a–z)',
      met: /[a-z]/.test(value)
    },
    {
      id: 'number',
      label: 'At least 1 number (0–9)',
      met: /\d/.test(value)
    },
    {
      id: 'special',
      label: 'At least 1 special character (e.g. !@#$%^&*)',
      met: /[^A-Za-z0-9\s]/.test(value)
    }
  ];
}

export function isPasswordCompliant(password: string): boolean {
  return evaluatePasswordRequirements(password).every((rule) => rule.met);
}

export function passwordPolicyValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = typeof control.value === 'string' ? control.value : '';
    if (!value) {
      return null;
    }
    const checks = evaluatePasswordRequirements(value);
    const failed = checks.filter((rule) => !rule.met);
    if (failed.length === 0) {
      return null;
    }
    return {
      passwordPolicy: failed.map((rule) => rule.id)
    };
  };
}
