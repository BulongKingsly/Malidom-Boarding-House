import { DOCUMENT } from '@angular/common';
import { Injectable, computed, inject, signal } from '@angular/core';

export type AppTheme = 'light' | 'dark';
export type AppFontScale = 'normal' | 'large' | 'xlarge';

export interface FontScaleOption {
  id: AppFontScale;
  label: string;
  hint: string;
}

export const FONT_SCALE_OPTIONS: readonly FontScaleOption[] = [
  { id: 'normal', label: 'Normal', hint: '100%' },
  { id: 'large', label: 'Large', hint: '112%' },
  { id: 'xlarge', label: 'Extra Large', hint: '125%' }
];

const THEME_STORAGE_KEY = 'mbhms_ui_theme';
const FONT_SCALE_STORAGE_KEY = 'mbhms_ui_font_scale';

@Injectable({ providedIn: 'root' })
export class UiPreferencesService {
  private readonly document = inject(DOCUMENT);

  readonly theme = signal<AppTheme>(this.readStoredTheme());
  readonly fontScale = signal<AppFontScale>(this.readStoredFontScale());
  readonly isDark = computed(() => this.theme() === 'dark');
  readonly fontScaleOptions = FONT_SCALE_OPTIONS;

  constructor() {
    this.applyTheme(this.theme());
    this.applyFontScale(this.fontScale());
  }

  setTheme(theme: AppTheme): void {
    this.theme.set(theme);
    this.applyTheme(theme);
    this.writeStorage(THEME_STORAGE_KEY, theme);
  }

  toggleTheme(): void {
    this.setTheme(this.theme() === 'dark' ? 'light' : 'dark');
  }

  setFontScale(scale: AppFontScale): void {
    this.fontScale.set(scale);
    this.applyFontScale(scale);
    this.writeStorage(FONT_SCALE_STORAGE_KEY, scale);
  }

  private applyTheme(theme: AppTheme): void {
    const root = this.document?.documentElement;
    if (!root) {
      return;
    }
    root.setAttribute('data-theme', theme);
    root.classList.toggle('dark', theme === 'dark');
  }

  private applyFontScale(scale: AppFontScale): void {
    const root = this.document?.documentElement;
    if (!root) {
      return;
    }
    root.setAttribute('data-font-scale', scale);
  }

  private readStoredTheme(): AppTheme {
    const saved = this.readStorage(THEME_STORAGE_KEY);
    return saved === 'dark' ? 'dark' : 'light';
  }

  private readStoredFontScale(): AppFontScale {
    const saved = this.readStorage(FONT_SCALE_STORAGE_KEY);
    if (saved === 'large' || saved === 'xlarge') {
      return saved;
    }
    return 'normal';
  }

  private readStorage(key: string): string | null {
    try {
      return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
    } catch {
      return null;
    }
  }

  private writeStorage(key: string, value: string): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(key, value);
      }
    } catch {
      // Ignore storage quota or privacy-mode errors.
    }
  }
}
