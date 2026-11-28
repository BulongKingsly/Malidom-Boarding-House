import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class SessionTimeoutService {
  public warning$ = new BehaviorSubject<boolean>(false);
  public expired$ = new BehaviorSubject<boolean>(false);
  public timeRemaining$ = new BehaviorSubject<number>(1800);

  private warningTimer: ReturnType<typeof setTimeout> | null = null;
  private expireTimer: ReturnType<typeof setTimeout> | null = null;
  private tickInterval: ReturnType<typeof setInterval> | null = null;

  startSession(): void {
    this.clearTimers();
    this.warning$.next(false);
    this.expired$.next(false);
    this.timeRemaining$.next(1800);

    this.warningTimer = setTimeout(() => {
      this.warning$.next(true);
    }, 25 * 60 * 1000);

    this.expireTimer = setTimeout(() => {
      this.expired$.next(true);
    }, 30 * 60 * 1000);

    this.tickInterval = setInterval(() => {
      const remaining = this.timeRemaining$.value - 1;
      this.timeRemaining$.next(Math.max(0, remaining));
    }, 1000);
  }

  endSession(): void {
    this.clearTimers();
    this.warning$.next(false);
    this.expired$.next(false);
    this.timeRemaining$.next(1800);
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
