import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { MaintenanceRequest, MaintenanceService } from '../maintenance.service';
import { MaintenanceManagementComponent } from './maintenance-management.component';

describe('MaintenanceManagementComponent', () => {
  let fixture: ComponentFixture<MaintenanceManagementComponent>;
  let component: MaintenanceManagementComponent;
  let maintenanceService: jasmine.SpyObj<MaintenanceService>;

  const request: MaintenanceRequest = {
    id: 'maintenance-1',
    title: 'Plumbing',
    description: 'Clogged sink',
    tenant: 'Test Tenant',
    tenantEmail: 'tenant@example.com',
    tenantId: 'tenant-1',
    room: '101',
    status: 'Pending',
    priority: 'Medium',
    updated: '2026-11-22T00:00:00.000Z'
  };

  beforeEach(async () => {
    maintenanceService = jasmine.createSpyObj<MaintenanceService>(
      'MaintenanceService',
      ['deleteRequest', 'updatePriority'],
      { requests$: of([request]) }
    );
    maintenanceService.deleteRequest.and.resolveTo();
    maintenanceService.updatePriority.and.resolveTo();

    await TestBed.configureTestingModule({
      imports: [MaintenanceManagementComponent],
      providers: [{ provide: MaintenanceService, useValue: maintenanceService }]
    }).compileComponents();

    fixture = TestBed.createComponent(MaintenanceManagementComponent);
    component = fixture.componentInstance;
    spyOn(component, 'triggerToast');
    fixture.detectChanges();
  });

  it('deletes a request only after confirmation', async () => {
    component.requestDelete(request);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Delete this maintenance request?');
    expect(maintenanceService.deleteRequest).not.toHaveBeenCalled();

    await component.confirmDelete();

    expect(maintenanceService.deleteRequest).toHaveBeenCalledWith(request.id);
    expect(component.requests).toEqual([]);
    expect(component.requestPendingDelete).toBeNull();
  });

  it('lets admins set a priority and saves the selected value', async () => {
    fixture.detectChanges();
    const prioritySelect = fixture.nativeElement.querySelector(
      '#priority-maintenance-1'
    ) as HTMLSelectElement;
    expect(prioritySelect).not.toBeNull();

    prioritySelect.selectedIndex = 2;
    prioritySelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(component.priorityDrafts[request.id]).toBe('Low');

    component.priorityDrafts[request.id] = 'Low';

    await component.updatePriority(request);

    expect(maintenanceService.updatePriority).toHaveBeenCalledWith(request, 'Low');
    expect(component.requests[0].priority).toBe('Low');
    expect(component.triggerToast).toHaveBeenCalledWith('Priority updated to Low.');
  });
});
