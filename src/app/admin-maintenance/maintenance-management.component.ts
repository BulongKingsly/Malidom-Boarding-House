import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  MaintenancePriority,
  MaintenanceRequest,
  MaintenanceService,
  MaintenanceStatus
} from '../maintenance.service';

@Component({
  selector: 'app-maintenance-management',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './maintenance-management.component.html',
  styleUrls: ['./maintenance-management.component.css']
})
export class MaintenanceManagementComponent {

  searchQuery: string = '';
  filterPriority: string = '';
  filterStatus: string = '';

  showToast: boolean = false;
  toastMessage: string = '';
  requests: MaintenanceRequest[] = [];
  adminReplies: Record<string, string> = {};
  priorityDrafts: Record<string, MaintenancePriority> = {};
  requestPendingDelete: MaintenanceRequest | null = null;
  deleteError = '';

  statusSteps: MaintenanceStatus[] = ['Pending', 'In Progress', 'Needs Information', 'Resolved'];
  statusOptions: MaintenanceStatus[] = ['Pending', 'In Progress', 'Needs Information', 'Resolved'];
  readonly priorityOptions: MaintenancePriority[] = ['High', 'Medium', 'Low'];

  constructor(private readonly maintenanceService: MaintenanceService) {
    this.maintenanceService.requests$.subscribe((requests) => {
      this.requests = requests;
      requests.forEach((request) => {
        this.priorityDrafts[request.id] ??= request.priority;
      });
    });
  }

  get filteredRequests(): MaintenanceRequest[] {
    return this.requests.filter(r => {
      const matchSearch =
        r.title.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
        r.tenant.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
        r.room.includes(this.searchQuery);
      const matchPriority = this.filterPriority ? r.priority === this.filterPriority : true;
      const matchStatus = this.filterStatus ? r.status === this.filterStatus : true;
      return matchSearch && matchPriority && matchStatus;
    });
  }

  isStepDone(currentStatus: string, step: string): boolean {
    const order = ['Pending', 'In Progress', 'Needs Information', 'Resolved'];
    return order.indexOf(currentStatus) >= order.indexOf(step);
  }

  async updateStatus(request: MaintenanceRequest): Promise<void> {
    const status = request.newStatus ?? request.status;
    if (status === request.status && !(this.adminReplies[request.id] ?? '').trim()) return;
    try {
      await this.maintenanceService.updateStatus(request, status, this.adminReplies[request.id] ?? '');
      this.adminReplies[request.id] = '';
      request.newStatus = undefined;
      this.triggerToast(`Update sent to ${request.tenant}.`);
    } catch (error) {
      console.error('Maintenance request update could not be saved:', error);
      this.triggerToast(error instanceof Error ? error.message : 'The request could not be updated.');
    }
  }

  async updatePriority(request: MaintenanceRequest): Promise<void> {
    const priority = this.priorityDrafts[request.id] ?? request.priority;
    if (priority === request.priority) return;
    try {
      await this.maintenanceService.updatePriority(request, priority);
      this.requests = this.requests.map((item) =>
        item.id === request.id ? { ...item, priority } : item
      );
      this.priorityDrafts[request.id] = priority;
      this.triggerToast(`Priority updated to ${priority}.`);
    } catch (error) {
      console.error('Maintenance request priority could not be saved:', error);
      this.priorityDrafts[request.id] = request.priority;
      this.triggerToast(error instanceof Error ? error.message : 'Priority could not be updated.');
    }
  }

  requestDelete(request: MaintenanceRequest): void {
    this.requestPendingDelete = request;
    this.deleteError = '';
  }

  cancelDelete(): void {
    this.requestPendingDelete = null;
    this.deleteError = '';
  }

  async confirmDelete(): Promise<void> {
    if (!this.requestPendingDelete) return;
    const request = this.requestPendingDelete;
    try {
      await this.maintenanceService.deleteRequest(request.id);
      this.requests = this.requests.filter((item) => item.id !== request.id);
      this.cancelDelete();
      this.triggerToast('Maintenance request deleted.');
    } catch (error) {
      console.error('Maintenance request could not be deleted:', error);
      this.deleteError = 'The maintenance request could not be deleted. Please try again.';
    }
  }

  triggerToast(message: string): void {
    this.toastMessage = message;
    this.showToast = true;
    setTimeout(() => this.showToast = false, 3000);
  }

}
