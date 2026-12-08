import { TestBed } from '@angular/core/testing';
import { UiPreferencesService } from './ui-preferences.service';

describe('UiPreferencesService', () => {
  beforeEach(() => {
    localStorage.removeItem('mbhms_ui_theme');
    localStorage.removeItem('mbhms_ui_font_scale');
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.removeAttribute('data-font-scale');
    document.documentElement.classList.remove('dark');
    TestBed.configureTestingModule({});
  });

  afterEach(() => {
    localStorage.removeItem('mbhms_ui_theme');
    localStorage.removeItem('mbhms_ui_font_scale');
    document.documentElement.setAttribute('data-theme', 'light');
    document.documentElement.setAttribute('data-font-scale', 'normal');
    document.documentElement.classList.remove('dark');
  });

  it('defaults to light theme and normal font scale', () => {
    const service = TestBed.inject(UiPreferencesService);

    expect(service.theme()).toBe('light');
    expect(service.isDark()).toBeFalse();
    expect(service.fontScale()).toBe('normal');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(document.documentElement.getAttribute('data-font-scale')).toBe('normal');
  });

  it('toggles dark mode and persists theme and font scale to localStorage and html attributes', () => {
    const service = TestBed.inject(UiPreferencesService);

    service.toggleTheme();
    expect(service.theme()).toBe('dark');
    expect(service.isDark()).toBeTrue();
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBeTrue();
    expect(localStorage.getItem('mbhms_ui_theme')).toBe('dark');

    service.setFontScale('xlarge');
    expect(service.fontScale()).toBe('xlarge');
    expect(document.documentElement.getAttribute('data-font-scale')).toBe('xlarge');
    expect(localStorage.getItem('mbhms_ui_font_scale')).toBe('xlarge');

    service.setTheme('light');
    expect(service.isDark()).toBeFalse();
    expect(document.documentElement.classList.contains('dark')).toBeFalse();
  });
});
