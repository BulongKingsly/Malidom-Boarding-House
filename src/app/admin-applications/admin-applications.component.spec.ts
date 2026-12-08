import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BehaviorSubject } from 'rxjs';
import { AuthService, RoomVisitation, TenantApplication } from '../auth.service';
import { AdminApplicationsComponent } from './admin-applications.component';

describe('AdminApplicationsComponent', () => {
  let fixture: ComponentFixture<AdminApplicationsComponent>;
  let component: AdminApplicationsComponent;
  let applications$: BehaviorSubject<TenantApplication[]>;
  let visitations$: BehaviorSubject<RoomVisitation[]>;
  let authService: {
    applications$: BehaviorSubject<TenantApplication[]>;
    visitations$: BehaviorSubject<RoomVisitation[]>;
    getApplications: () => TenantApplication[];
    approveApplication: jasmine.Spy;
    rejectApplication: jasmine.Spy;
    deleteApplication: jasmine.Spy;
    decideRoomVisitation: jasmine.Spy;
    deleteRoomVisitation: jasmine.Spy;
  };

  const sampleApplication: TenantApplication = {
    id: 'app-1',
    fullname: 'Maria Santos',
    email: 'maria@example.com',
    phone: '09171234567',
    preferredRoom: 'Room 201',
    numberOfOccupants: 1,
    desiredMoveInDate: '2026-12-15',
    notes: 'Prefers lower bunk.',
    smsConsent: true,
    status: 'Pending',
    submittedAt: '2026-12-01T08:00:00.000Z'
  };

  const competingApplication: TenantApplication = {
    id: 'app-2',
    fullname: 'Jose Rizal',
    email: 'jose@example.com',
    phone: '09179876543',
    preferredRoom: 'Room 201',
    numberOfOccupants: 1,
    desiredMoveInDate: '2026-12-16',
    notes: '',
    smsConsent: true,
    status: 'Pending',
    submittedAt: '2026-12-02T08:00:00.000Z'
  };

  beforeEach(async () => {
    applications$ = new BehaviorSubject<TenantApplication[]>([
      sampleApplication,
      competingApplication
    ]);
    visitations$ = new BehaviorSubject<RoomVisitation[]>([{
      id: 'visit-1',
      fullname: 'Paolo Reyes',
      email: 'paolo@example.com',
      phone: '09175556666',
      preferredRoom: 'Room 201',
      preferredVisitDate: '2026-12-20',
      preferredVisitTime: 'Afternoon (1:00 PM - 5:00 PM)',
      notes: 'Would like to check natural lighting.',
      smsConsent: true,
      status: 'Pending',
      submittedAt: '2026-12-03T10:00:00.000Z'
    }]);
    authService = {
      applications$,
      visitations$,
      getApplications: () => applications$.value,
      decideRoomVisitation: jasmine.createSpy('decideRoomVisitation').and.resolveTo({
        success: true,
        message: 'Room visitation confirmed.',
        smsStatus: 'queued'
      }),
      deleteRoomVisitation: jasmine.createSpy('deleteRoomVisitation').and.resolveTo({
        success: true,
        message: 'Room visitation request deleted.'
      }),
      approveApplication: jasmine.createSpy('approveApplication').and.resolveTo({
        success: true,
        message: 'Application approved.',
        passwordSetupEmailSent: true,
        smsFailureCount: 0
      }),
      rejectApplication: jasmine.createSpy('rejectApplication').and.resolveTo({
        success: true,
        message: 'Application rejected.',
        smsQueued: true,
        smsStatus: 'queued'
      }),
      deleteApplication: jasmine.createSpy('deleteApplication')
    };

    await TestBed.configureTestingModule({
      imports: [AdminApplicationsComponent],
      providers: [{ provide: AuthService, useValue: authService }]
    }).compileComponents();

    fixture = TestBed.createComponent(AdminApplicationsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('opens and closes applicant details via the View icon button in Actions', () => {
    const root = fixture.nativeElement as HTMLElement;
    const viewBtn = root.querySelector('button.view-icon-btn') as HTMLButtonElement | null;

    expect(viewBtn).toBeTruthy();
    // Default sort is newest submitted first: Jose Rizal (Dec 2) appears before Maria Santos (Dec 1)
    expect(viewBtn?.getAttribute('aria-label')).toBe('View details for Jose Rizal');
    expect(component.selectedApplication).toBeNull();

    viewBtn?.click();
    fixture.detectChanges();

    expect(component.selectedApplication?.id).toBe('app-2');
    expect(root.querySelector('#applicant-details-title')?.textContent?.trim()).toBe('Jose Rizal');

    const closeBtn = root.querySelector('button.close-details') as HTMLButtonElement | null;
    closeBtn?.click();
    fixture.detectChanges();

    expect(component.selectedApplication).toBeNull();
  });

  it('sorts applications by newest first, oldest first, and pending first, and displays Submitted timestamps', () => {
    const approvedNewest: TenantApplication = {
      id: 'app-3',
      fullname: 'Clara Reyes',
      email: 'clara@example.com',
      phone: '09170001111',
      preferredRoom: 'Room 101',
      numberOfOccupants: 1,
      desiredMoveInDate: '2026-12-20',
      notes: '',
      smsConsent: true,
      status: 'Approved',
      submittedAt: '2026-12-03T08:00:00.000Z'
    };
    applications$.next([sampleApplication, approvedNewest, competingApplication]);
    fixture.detectChanges();

    expect(component.sortedApplications.map((a) => a.id)).toEqual(['app-3', 'app-2', 'app-1']);

    component.sortOrder = 'oldest';
    fixture.detectChanges();
    expect(component.sortedApplications.map((a) => a.id)).toEqual(['app-1', 'app-2', 'app-3']);

    component.sortOrder = 'pending-first';
    fixture.detectChanges();
    expect(component.sortedApplications.map((a) => a.id)).toEqual(['app-2', 'app-1', 'app-3']);

    const root = fixture.nativeElement as HTMLElement;
    expect(root.textContent).toContain('Submitted');
    expect(root.querySelectorAll('.submitted-cell').length).toBe(3);
  });

  it('shows competing-applicant warning and submits optional approval remark', async () => {
    component.openApproveModal(sampleApplication);
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    expect(component.competingPendingCount).toBe(1);
    expect(root.querySelector('.competing-warning')?.textContent).toContain('1 other pending application');
    expect(component.canConfirmDecision).toBeTrue();

    component.decisionRemark = 'Bring 1 valid ID on move-in day.';
    await component.confirmDecision();

    expect(authService.approveApplication).toHaveBeenCalledWith(
      'app-1',
      'maria@example.com',
      'Bring 1 valid ID on move-in day.'
    );
    expect(component.decisionApplication).toBeNull();
    expect(component.statusIsError).toBeFalse();
  });

  it('requires a rejection reason before confirming rejection', async () => {
    component.openRejectModal(sampleApplication);
    fixture.detectChanges();

    expect(component.canConfirmDecision).toBeFalse();

    component.decisionRemark = '   ';
    await component.confirmDecision();
    expect(authService.rejectApplication).not.toHaveBeenCalled();
    expect(component.decisionError).toContain('reason');

    component.decisionRemark = 'Incomplete contact verification.';
    expect(component.canConfirmDecision).toBeTrue();
    await component.confirmDecision();

    expect(authService.rejectApplication).toHaveBeenCalledWith(
      'app-1',
      'Incomplete contact verification.'
    );
    expect(component.decisionApplication).toBeNull();
    expect(component.statusIsError).toBeFalse();
  });

  it('displays room visitation requests in the Room Visits tab and confirms them with an optional note', async () => {
    component.activeTab = 'visitations';
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    expect(page.textContent).toContain('Paolo Reyes');
    expect(page.textContent).toContain('2026-12-20');

    component.openVisitationDecision(visitations$.value[0], 'Confirmed');
    component.visitationDecisionNote = 'Look for the caretaker at the gate.';
    await component.confirmVisitationDecision();

    expect(authService.decideRoomVisitation).toHaveBeenCalledWith(
      'visit-1',
      'Confirmed',
      'Look for the caretaker at the gate.'
    );
    expect(component.visitationDecisionTarget).toBeNull();
    expect(component.statusIsError).toBeFalse();
  });
});
