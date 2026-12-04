import { Injectable, Injector, inject, runInInjectionContext } from '@angular/core';
import {
  Firestore,
  collection,
  collectionData,
  deleteDoc,
  doc,
  setDoc,
  query,
  arrayUnion,
  updateDoc,
  where
} from '@angular/fire/firestore';
import { Observable, catchError, distinctUntilChanged, of, shareReplay, switchMap } from 'rxjs';
import { AuthService } from './auth.service';
import { NotificationService } from './notification.service';
import { TenantPhotoUploadService } from './tenant-photo-upload.service';
import { RequestActivity } from './request-activity';

export type MaintenanceStatus = 'Pending' | 'In Progress' | 'Needs Information' | 'Resolved';
export type MaintenancePriority = 'High' | 'Medium' | 'Low';

export interface MaintenanceRequest {
  id: string;
  title: string;
  description: string;
  tenant: string;
  tenantEmail: string;
  tenantId?: string;
  room: string;
  status: MaintenanceStatus;
  priority: MaintenancePriority;
  updated: string;
  imageUrls?: string[];
  reply?: string;
  tenantResponse?: string;
  tenantResponseAt?: string;
  statusHistory?: RequestActivity[];
  newStatus?: MaintenanceStatus;
}

@Injectable({ providedIn: 'root' })
export class MaintenanceService {
  private readonly firestore = inject(Firestore, { optional: true });
  private readonly injector = inject(Injector);
  private readonly authService = inject(AuthService);
  private readonly notificationService = inject(NotificationService);
  private readonly photoUpload = inject(TenantPhotoUploadService);
  readonly requests$: Observable<MaintenanceRequest[]>;

  constructor() {
    const firestore = this.firestore;
    if (!firestore) {
      this.requests$ = of([]);
      return;
    }

    const user$ = this.authService.currentUser$ ?? of(this.authService.getCurrentUser());
    this.requests$ = user$.pipe(
      distinctUntilChanged(
        (prev, curr) => prev?.id === curr?.id && prev?.role === curr?.role && prev?.email === curr?.email
      ),
      switchMap((user) => {
        if (!user) {
          return of([] as MaintenanceRequest[]);
        }
        return runInInjectionContext(this.injector, () => {
          const requests = collection(firestore, 'maintenanceRequests');
          const requestsQuery = user.role === 'admin'
            ? requests
            : query(requests, where('tenantEmail', '==', user.email.trim().toLowerCase()));
          return (collectionData(requestsQuery, { idField: 'id' }) as Observable<MaintenanceRequest[]>).pipe(
            catchError((error) => {
              console.error('Maintenance requests could not be loaded:', error);
              return of([] as MaintenanceRequest[]);
            })
          );
        });
      }),
      shareReplay({ bufferSize: 1, refCount: true })
    );
  }

  async submit(input: {
    tenant: string;
    tenantEmail: string;
    room: string;
    title: string;
    description: string;
    priority: MaintenancePriority;
    tenantId: string;
    photos?: File[];
  }): Promise<void> {
    const firestore = this.firestore;
    if (!firestore) {
      throw new Error('Firestore is not configured.');
    }
    const user = await this.authService.getCurrentUserWhenReady();
    if (!user || user.role !== 'tenant') {
      throw new Error('Sign in with your tenant account to submit this request.');
    }
    const tenantEmail = user.email.trim().toLowerCase();
    if (!tenantEmail) {
      throw new Error('The signed-in tenant account has no email address.');
    }

    const requestRef = doc(collection(firestore, 'maintenanceRequests'));
    const uploaded = await this.photoUpload.upload(user.id, requestRef.id, input.photos ?? []);
    const now = new Date().toISOString();
    try {
      await setDoc(requestRef, {
        tenant: input.tenant,
        tenantEmail,
        tenantId: user.id,
        room: input.room,
        title: input.title,
        description: input.description,
        priority: input.priority,
        imageUrls: uploaded.imageUrls,
        status: 'Pending',
        updated: now,
        statusHistory: [{
          status: 'Pending',
          updatedAt: now,
          actor: 'Tenant',
          message: 'Request submitted'
        }]
      });
    } catch (error) {
      await this.photoUpload.deleteUploaded(uploaded.refs);
      throw error;
    }
  }

  async updateStatus(
    request: MaintenanceRequest,
    status: MaintenanceStatus,
    reply: string
  ): Promise<void> {
    const firestore = this.firestore;
    if (!firestore) {
      throw new Error('Firestore is not configured.');
    }
    const normalizedReply = reply.trim();
    if (status === 'Needs Information' && !normalizedReply) {
      throw new Error('Add a message explaining what information is needed.');
    }
    if (normalizedReply.length > 2000) {
      throw new Error('The reply must be 2000 characters or fewer.');
    }
    if (request.status === status && (normalizedReply === '' || normalizedReply === request.reply)) {
      return;
    }

    const updatedAt = new Date().toISOString();
    const adminName = this.authService.getCurrentUser()?.fullname || 'Administrator';
    const activity: RequestActivity = {
      status,
      updatedAt,
      actor: 'Admin',
      message: normalizedReply || (request.status !== status ? `Status changed to ${status}` : undefined)
    };
    await updateDoc(doc(firestore, 'maintenanceRequests', request.id), {
      status,
      updated: updatedAt,
      ...(normalizedReply ? { reply: normalizedReply } : {}),
      statusHistory: arrayUnion(activity)
    });
    this.notificationService.notifyTenant(request.tenantEmail, {
      title: 'Maintenance request update',
      message: normalizedReply
        ? `${request.title}: ${normalizedReply}`
        : `${request.title} status changed to ${status}.`,
      type: 'requests',
      link: '/tenant/requests'
    });
  }

  async updatePriority(
    request: MaintenanceRequest,
    priority: MaintenancePriority
  ): Promise<void> {
    const firestore = this.firestore;
    if (!firestore) {
      throw new Error('Firestore is not configured.');
    }
    if (request.priority === priority) {
      return;
    }

    const updatedAt = new Date().toISOString();
    await updateDoc(doc(firestore, 'maintenanceRequests', request.id), {
      priority,
      updated: updatedAt,
      statusHistory: arrayUnion({
        status: request.status,
        updatedAt,
        actor: 'Admin',
        message: `Priority changed to ${priority}`
      } satisfies RequestActivity)
    });
    this.notificationService.notifyTenant(request.tenantEmail, {
      title: 'Maintenance request priority updated',
      message: `${request.title} priority changed to ${priority}.`,
      type: 'requests',
      link: '/tenant/requests'
    });
  }

  async deleteRequest(id: string): Promise<void> {
    const firestore = this.firestore;
    if (!firestore) {
      throw new Error('Firestore is not configured.');
    }
    await deleteDoc(doc(firestore, 'maintenanceRequests', id));
  }

  async respondToInformation(
    request: MaintenanceRequest,
    response: string,
    photos: File[] = []
  ): Promise<void> {
    const firestore = this.firestore;
    if (!firestore) {
      throw new Error('Firestore is not configured.');
    }
    const user = this.authService.getCurrentUser();
    const normalizedResponse = response.trim();
    if (!user || user.role !== 'tenant' ||
        user.email.trim().toLowerCase() !== request.tenantEmail.trim().toLowerCase() ||
        (request.tenantId && user.id !== request.tenantId)) {
      throw new Error('Sign in with the tenant account that submitted this request.');
    }
    if (request.status !== 'Needs Information') {
      throw new Error('This request is not waiting for more information.');
    }
    if (!normalizedResponse && photos.length === 0) {
      throw new Error('Enter a response or attach at least one photo.');
    }
    if (normalizedResponse.length > 2000) {
      throw new Error('Your response must be 2000 characters or fewer.');
    }

    const updatedAt = new Date().toISOString();
    const uploaded = await this.photoUpload.upload(user.id, request.id, photos);
    const responseMessage = normalizedResponse || 'Photos attached';
    try {
      await updateDoc(doc(firestore, 'maintenanceRequests', request.id), {
        status: 'In Progress',
        updated: updatedAt,
        tenantResponse: responseMessage,
        tenantResponseAt: updatedAt,
        statusHistory: arrayUnion({
          status: 'In Progress',
          updatedAt,
          actor: 'Tenant',
          message: responseMessage,
          ...(uploaded.imageUrls.length ? { imageUrls: uploaded.imageUrls } : {})
        } satisfies RequestActivity)
      });
    } catch (error) {
      await this.photoUpload.deleteUploaded(uploaded.refs);
      throw error;
    }
    this.notificationService.notifyAdmins({
      title: 'Tenant responded to a maintenance request',
      message: `${request.tenant} provided more information for "${request.title}".`,
      type: 'requests',
      link: '/admin/maintenance'
    });
  }
}
