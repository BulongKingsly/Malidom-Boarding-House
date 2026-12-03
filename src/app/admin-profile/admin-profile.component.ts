import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Firestore, doc, getDoc, updateDoc } from '@angular/fire/firestore';
import { Storage, getDownloadURL, ref, uploadBytes } from '@angular/fire/storage';
import { AuthService } from '../auth.service';

@Component({
  selector: 'app-admin-profile',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './admin-profile.component.html',
  styleUrls: ['./admin-profile.component.css']
})
export class AdminProfileComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly firestore = inject(Firestore, { optional: true });
  private readonly storage = inject(Storage, { optional: true });

  isEditing = false;
  isSaving = false;
  saveSuccess = false;
  statusMessage = '';
  photoPreview: string | null = null;
  private photoFile: File | null = null;

  profile = {
    name: '',
    email: '',
    phone: '',
    role: 'Administrator',
    photoURL: ''
  };
  draft = { ...this.profile };

  async ngOnInit(): Promise<void> {
    const user = await this.authService.getCurrentUserWhenReady?.() ?? this.authService.getCurrentUser();
    if (!user || user.role !== 'admin') {
      this.statusMessage = 'Your administrator profile could not be loaded.';
      return;
    }

    this.profile = {
      name: user.fullname || '',
      email: user.email || '',
      phone: user.phone || '',
      role: 'Administrator',
      photoURL: user.photoURL || ''
    };

    if (this.firestore) {
      try {
        const snap = await getDoc(doc(this.firestore, 'users', user.id));
        if (snap.exists()) {
          const data = snap.data() as Record<string, unknown>;
          this.profile = {
            ...this.profile,
            name: (data['fullname'] as string) || this.profile.name,
            email: (data['email'] as string) || this.profile.email,
            phone: (data['phone'] as string) || this.profile.phone,
            photoURL: (data['photoURL'] as string) || this.profile.photoURL
          };
        }
      } catch (error) {
        console.error('Admin profile details could not be refreshed:', error);
      }
    }

    this.draft = { ...this.profile };
  }

  startEdit(): void {
    this.draft = { ...this.profile };
    this.isEditing = true;
    this.saveSuccess = false;
    this.statusMessage = '';
  }

  cancelEdit(): void {
    this.draft = { ...this.profile };
    this.isEditing = false;
    this.photoPreview = null;
    this.photoFile = null;
    this.statusMessage = '';
  }

  async saveEdit(): Promise<void> {
    const user = this.authService.getCurrentUser();
    if (!user || user.role !== 'admin' || !this.firestore) {
      this.statusMessage = 'Your administrator profile could not be updated.';
      return;
    }

    const trimmedName = this.draft.name.trim();
    const trimmedPhone = this.draft.phone.trim();
    if (!trimmedName || trimmedName.length > 120) {
      this.statusMessage = 'Enter a display name between 1 and 120 characters.';
      return;
    }
    if (trimmedPhone.length > 30) {
      this.statusMessage = 'Phone number must be 30 characters or fewer.';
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

      await updateDoc(doc(this.firestore, 'users', user.id), {
        fullname: trimmedName,
        phone: trimmedPhone,
        ...(photoURL ? { photoURL } : {}),
        updatedAt: new Date().toISOString()
      });

      this.profile = {
        ...this.draft,
        name: trimmedName,
        phone: trimmedPhone,
        photoURL
      };
      this.draft = { ...this.profile };
      this.photoPreview = null;
      this.photoFile = null;
      this.isEditing = false;
      this.saveSuccess = true;
    } catch (error) {
      console.error('Admin profile could not be saved:', error);
      this.statusMessage = 'Your profile could not be saved. Please check your connection and permissions, then try again.';
    } finally {
      this.isSaving = false;
    }
  }

  onPhotoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size >= 5 * 1024 * 1024) {
      this.statusMessage = 'Choose an image smaller than 5 MB.';
      input.value = '';
      return;
    }
    this.statusMessage = '';
    this.photoFile = file;
    const reader = new FileReader();
    reader.onload = () => { this.photoPreview = typeof reader.result === 'string' ? reader.result : null; };
    reader.onerror = () => {
      this.statusMessage = 'The selected image could not be read.';
      this.photoFile = null;
      this.photoPreview = null;
    };
    reader.readAsDataURL(file);
  }

  get initials(): string {
    return (this.profile.name || this.profile.email || 'A')
      .split(/\s+|@/)
      .filter(Boolean)
      .map((w) => w[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || 'AD';
  }
}
