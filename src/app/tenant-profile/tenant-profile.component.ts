import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Firestore, doc, getDoc, updateDoc } from '@angular/fire/firestore';
import { Storage, getDownloadURL, ref, uploadBytes } from '@angular/fire/storage';
import { AuthService } from '../auth.service';

@Component({
  selector: 'app-tenant-profile',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './tenant-profile.component.html',
  styleUrls: ['./tenant-profile.component.css']
})
export class TenantProfileComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly firestore = inject(Firestore, { optional: true });
  private readonly storage = inject(Storage, { optional: true });

  isEditing = false;
  saveSuccess = false;
  isSaving = false;
  statusMessage = '';
  photoPreview: string | null = null;
  private photoFile: File | null = null;

  profile = {
    name: '',
    email: '',
    phone: '',
    room: '',
    leaseStatus: '',
    leaseStart: '',
    leaseEnd: '',
    address: '',
    emergencyContact: '',
    smsConsent: false,
    photoURL: ''
  };

  draft = { ...this.profile };

  async ngOnInit(): Promise<void> {
    const user = this.authService.getCurrentUser();
    if (!user || !this.firestore) {
      this.statusMessage = 'Your Firebase profile could not be loaded.';
      return;
    }
    try {
      const [userSnapshot, tenantSnapshot] = await Promise.all([
        getDoc(doc(this.firestore, 'users', user.id)),
        getDoc(doc(this.firestore, 'tenants', user.id))
      ]);
      if (!tenantSnapshot.exists()) {
        this.statusMessage = 'No tenant record is linked to this account.';
        return;
      }
      const tenant = tenantSnapshot.data();
      const userProfile = userSnapshot.data();
      this.profile = {
        name: user.fullname || tenant['name'] || '',
        email: user.email,
        phone: tenant['phone'] ?? '',
        room: tenant['roomNumber'] ?? '',
        leaseStatus: tenant['leaseStatus'] ?? '',
        leaseStart: tenant['leaseStartDate'] ?? '',
        leaseEnd: tenant['leaseEndDate'] ?? '',
        address: tenant['address'] ?? '',
        emergencyContact: tenant['emergencyContact'] ?? '',
        smsConsent: tenant['smsConsent'] === true,
        photoURL: userProfile?.['photoURL'] ?? ''
      };
      this.draft = { ...this.profile };
    } catch (error) {
      console.error('Tenant profile could not be loaded:', error);
      this.statusMessage = 'Your profile could not be loaded. Please try again.';
    }
  }

  startEdit(): void {
    this.draft = { ...this.profile };
    this.isEditing = true;
    this.saveSuccess = false;
    this.statusMessage = '';
  }

  cancelEdit(): void {
    this.isEditing = false;
    this.photoPreview = null;
    this.photoFile = null;
    this.draft = { ...this.profile };
    this.statusMessage = '';
  }

  async saveEdit(): Promise<void> {
    const user = this.authService.getCurrentUser();
    if (!user || !this.firestore) {
      this.statusMessage = 'Your Firebase profile could not be updated.';
      return;
    }
    this.isSaving = true;
    this.saveSuccess = false;
    this.statusMessage = '';
    try {
      let photoURL = this.profile.photoURL;
      if (this.photoFile) {
        if (!this.storage) {
          throw new Error('Firebase Storage is not configured.');
        }
        const photoRef = ref(this.storage, `profile-photos/${user.id}/profile`);
        const upload = await uploadBytes(photoRef, this.photoFile);
        photoURL = await getDownloadURL(upload.ref);
      }

      await updateDoc(doc(this.firestore, 'tenants', user.id), {
        phone: this.draft.phone.trim(),
        address: this.draft.address.trim(),
        emergencyContact: this.draft.emergencyContact.trim(),
        smsConsent: this.draft.smsConsent,
        smsConsentVersion: 'tenant-alerts-v1',
        smsConsentUpdatedAt: new Date().toISOString()
      });
      if (photoURL !== this.profile.photoURL) {
        await this.authService.updateProfilePhoto(photoURL);
      }

      this.profile = { ...this.draft, photoURL };
      this.draft = { ...this.profile };
      this.photoPreview = null;
      this.photoFile = null;
      this.isEditing = false;
      this.saveSuccess = true;
    } catch (error) {
      console.error('Tenant profile could not be saved:', error);
      this.statusMessage = 'Your profile could not be saved. Please try again.';
    } finally {
      this.isSaving = false;
    }
  }

  onPhotoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) {
      return;
    }
    if (!file.type.startsWith('image/') || file.size >= 5 * 1024 * 1024) {
      this.statusMessage = 'Choose an image smaller than 5 MB.';
      input.value = '';
      return;
    }
    this.statusMessage = '';
    this.photoFile = file;
    const reader = new FileReader();
    reader.onload = () => {
      this.photoPreview = typeof reader.result === 'string' ? reader.result : null;
    };
    reader.onerror = () => {
      this.statusMessage = 'The selected image could not be read.';
      this.photoFile = null;
      this.photoPreview = null;
    };
    reader.readAsDataURL(file);
  }

  get initials(): string {
    return this.profile.name
      .split(/\s+/)
      .filter(Boolean)
      .map((word) => word[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || 'TN';
  }
}
