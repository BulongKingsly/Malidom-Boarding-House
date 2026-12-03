import { TestBed } from '@angular/core/testing';
import { SessionTimeoutService } from './session-timeout.service';

describe('SessionTimeoutService', () => {
  let service: SessionTimeoutService;

  beforeEach(() => {
    jasmine.clock().install();
    jasmine.clock().mockDate(new Date('2026-11-30T12:00:00.000Z'));
    TestBed.configureTestingModule({});
    service = TestBed.inject(SessionTimeoutService);
  });

  afterEach(() => {
    service.endSession();
    jasmine.clock().uninstall();
  });

  it('emits warning at 25 minutes and expires at 30 minutes of inactivity', () => {
    service.startSession();

    expect(service.warning$.value).toBeFalse();
    expect(service.expired$.value).toBeFalse();

    jasmine.clock().tick(25 * 60 * 1000);
    expect(service.warning$.value).toBeTrue();
    expect(service.expired$.value).toBeFalse();
    expect(service.timeRemaining$.value).toBe(300);

    jasmine.clock().tick(5 * 60 * 1000);
    expect(service.warning$.value).toBeFalse();
    expect(service.expired$.value).toBeTrue();
    expect(service.timeRemaining$.value).toBe(0);
  });

  it('resets the warning and expiration timers when extendSession is called', () => {
    service.startSession();

    jasmine.clock().tick(26 * 60 * 1000);
    expect(service.warning$.value).toBeTrue();

    service.extendSession();
    expect(service.warning$.value).toBeFalse();
    expect(service.expired$.value).toBeFalse();
    expect(service.timeRemaining$.value).toBe(1800);

    jasmine.clock().tick(10 * 60 * 1000);
    expect(service.warning$.value).toBeFalse();
    expect(service.expired$.value).toBeFalse();
  });

  it('resets the idle timer on user interaction events', () => {
    service.startSession();

    jasmine.clock().tick(20 * 60 * 1000);
    window.dispatchEvent(new Event('keydown'));

    jasmine.clock().tick(20 * 60 * 1000);
    expect(service.warning$.value).toBeFalse();
    expect(service.expired$.value).toBeFalse();

    jasmine.clock().tick(10 * 60 * 1000);
    expect(service.expired$.value).toBeTrue();
  });

  it('stops timers cleanly when endSession is called', () => {
    service.startSession();
    service.endSession();

    jasmine.clock().tick(35 * 60 * 1000);
    expect(service.warning$.value).toBeFalse();
    expect(service.expired$.value).toBeFalse();
  });
});
