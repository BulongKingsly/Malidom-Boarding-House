import { Injectable, NgZone, OnDestroy, inject } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export interface SessionTimeoutConfig {
  warningAfterMs?: number;
  expireAfterMs?: number;
}

const DEFAULT_WARNING_AFTER_MS = 25 * 60 * 1000;
const DEFAULT_EXPIRE_AFTER_MS = 30 * 60 * 1000;
const ACTIVITY_RESET_THROTTLE_MS = 1000;
const ACTIVITY_EVENTS: ReadonlyArray<keyof WindowEventMap> = [
  'click',
  'keydown',
  'pointerdown',
  'scroll',
  'touchstart'
];

@Injectable({
  providedIn: 'root'
})
export class SessionTimeoutService implements OnDestroy {
  private readonly ngZone = inject(NgZone, { optional: true });

  public warning$ = new BehaviorSubject<boolean>(false);
  public expired$ = new BehaviorSubject<boolean>(false);
  public timeRemaining$ = new BehaviorSubject<number>(DEFAULT_EXPIRE_AFTER_MS / 1000);

  private warningTimer: ReturnType<typeof setTimeout> | null = null;
  private expireTimer: ReturnType<typeof setTimeout> | null = null;
  private tickInterval: ReturnType<typeof setInterval> | null = null;
  private warningAfterMs = DEFAULT_WARNING_AFTER_MS;
  private expireAfterMs = DEFAULT_EXPIRE_AFTER_MS;
  private active = false;
  private expiresAtMs = 0;
  private lastActivityResetMs = 0;
  private listenersAttached = false;

  private readonly handleUserActivity = (): void => {
    if (!this.active || this.expired$.value) {
      return;
    }
    const now = Date.now();
    if (now - this.lastActivityResetMs < ACTIVITY_RESET_THROTTLE_MS) {
      return;
    }
    this.lastActivityResetMs = now;
    this.scheduleTimers();
  };

  startSession(config?: SessionTimeoutConfig): void {
    this.warningAfterMs = config?.warningAfterMs ?? DEFAULT_WARNING_AFTER_MS;
    this.expireAfterMs = config?.expireAfterMs ?? DEFAULT_EXPIRE_AFTER_MS;
    this.active = true;
    this.lastActivityResetMs = Date.now();
    this.attachActivityListeners();
    this.scheduleTimers();
  }

  extendSession(): void {
    if (!this.active || this.expired$.value) {
      return;
    }
    this.lastActivityResetMs = Date.now();
    this.scheduleTimers();
  }

  endSession(): void {
    this.active = false;
    this.clearTimers();
    this.detachActivityListeners();
    this.emitState(false, false, Math.ceil(this.expireAfterMs / 1000));
  }

  ngOnDestroy(): void {
    this.endSession();
  }

  private scheduleTimers(): void {
    this.clearTimers();
    this.expiresAtMs = Date.now() + this.expireAfterMs;
    const totalSeconds = Math.max(0, Math.ceil(this.expireAfterMs / 1000));
    this.emitState(false, false, totalSeconds);

    const runTimers = () => {
      this.warningTimer = setTimeout(() => {
        if (!this.active || this.expired$.value) {
          return;
        }
        const remainingSeconds = Math.max(0, Math.ceil((this.expiresAtMs - Date.now()) / 1000));
        this.runInZone(() => {
          this.timeRemaining$.next(remainingSeconds);
          this.warning$.next(true);
        });
        this.startWarningCountdown();
      }, this.warningAfterMs);

      this.expireTimer = setTimeout(() => {
        if (!this.active) {
          return;
        }
        this.active = false;
        this.clearTimers();
        this.detachActivityListeners();
        this.runInZone(() => {
          this.timeRemaining$.next(0);
          this.warning$.next(false);
          this.expired$.next(true);
        });
      }, this.expireAfterMs);
    };

    if (this.ngZone) {
      this.ngZone.runOutsideAngular(runTimers);
    } else {
      runTimers();
    }
  }

  private startWarningCountdown(): void {
    if (this.tickInterval) {
      clearInterval(this.tickInterval);
    }
    const startInterval = () => {
      this.tickInterval = setInterval(() => {
        if (!this.active || this.expired$.value) {
          return;
        }
        const remainingSeconds = Math.max(0, Math.ceil((this.expiresAtMs - Date.now()) / 1000));
        this.runInZone(() => {
          this.timeRemaining$.next(remainingSeconds);
        });
      }, 1000);
    };
    if (this.ngZone) {
      this.ngZone.runOutsideAngular(startInterval);
    } else {
      startInterval();
    }
  }

  private attachActivityListeners(): void {
    if (this.listenersAttached || typeof window === 'undefined') {
      return;
    }
    const attach = () => {
      for (const eventName of ACTIVITY_EVENTS) {
        window.addEventListener(eventName, this.handleUserActivity, { passive: true });
      }
      this.listenersAttached = true;
    };
    if (this.ngZone) {
      this.ngZone.runOutsideAngular(attach);
    } else {
      attach();
    }
  }

  private detachActivityListeners(): void {
    if (!this.listenersAttached || typeof window === 'undefined') {
      return;
    }
    for (const eventName of ACTIVITY_EVENTS) {
      window.removeEventListener(eventName, this.handleUserActivity);
    }
    this.listenersAttached = false;
  }

  private emitState(warning: boolean, expired: boolean, seconds: number): void {
    this.runInZone(() => {
      if (this.warning$.value !== warning) {
        this.warning$.next(warning);
      }
      if (this.expired$.value !== expired) {
        this.expired$.next(expired);
      }
      if (this.timeRemaining$.value !== seconds) {
        this.timeRemaining$.next(seconds);
      }
    });
  }

  private runInZone(fn: () => void): void {
    if (this.ngZone && !NgZone.isInAngularZone()) {
      this.ngZone.run(fn);
    } else {
      fn();
    }
  }

  private clearTimers(): void {
    if (this.warningTimer) {
      clearTimeout(this.warningTimer);
      this.warningTimer = null;
    }
    if (this.expireTimer) {
      clearTimeout(this.expireTimer);
      this.expireTimer = null;
    }
    if (this.tickInterval) {
      clearInterval(this.tickInterval);
      this.tickInterval = null;
    }
  }
}
