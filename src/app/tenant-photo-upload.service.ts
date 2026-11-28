import { Injectable, inject } from '@angular/core';
import {
  Storage,
  deleteObject,
  getDownloadURL,
  ref as storageRef,
  uploadBytes
} from '@angular/fire/storage';
import { AuthService } from './auth.service';
import { compressImageFile } from './image-compression';

const maxPhotos = 8;
const maxPhotoSize = 1024 * 1024;
const allowedImageTypes = ['image/jpeg', 'image/png', 'image/webp'];

export interface UploadedTenantPhotos {
  imageUrls: string[];
  refs: ReturnType<typeof storageRef>[];
}

@Injectable({ providedIn: 'root' })
export class TenantPhotoUploadService {
  private readonly storage = inject(Storage, { optional: true });
  private readonly auth = inject(AuthService);

  async upload(tenantId: string, recordId: string, files: File[]): Promise<UploadedTenantPhotos> {
    const user = this.auth.getCurrentUser();
    if (!user || user.role !== 'tenant' || user.id !== tenantId) {
      throw new Error('Sign in with your tenant account to upload request photos.');
    }
    if (files.length > maxPhotos) {
      throw new Error(`Choose no more than ${maxPhotos} photos.`);
    }
    if (files.length === 0) {
      return { imageUrls: [], refs: [] };
    }
    if (!this.storage) {
      throw new Error('Firebase Storage is not configured.');
    }

    const uploaded: UploadedTenantPhotos = { imageUrls: [], refs: [] };
    try {
      for (const file of files) {
        if (!allowedImageTypes.includes(file.type) || file.size > 20 * 1024 * 1024) {
          throw new Error('Choose JPG, PNG, or WebP photos no larger than 20 MB each.');
        }
        const compressed = await compressImageFile(
          file,
          maxPhotoSize,
          'A photo could not be compressed below 1 MB. Choose a smaller image.'
        );
        const imageRef = storageRef(
          this.storage,
          `tenant-request-photos/${tenantId}/${recordId}/${crypto.randomUUID()}.jpg`
        );
        const result = await uploadBytes(imageRef, compressed, { contentType: 'image/jpeg' });
        uploaded.refs.push(result.ref);
        uploaded.imageUrls.push(await getDownloadURL(result.ref));
      }
      return uploaded;
    } catch (error) {
      await this.deleteUploaded(uploaded.refs);
      throw error;
    }
  }

  async deleteUploaded(refs: ReturnType<typeof storageRef>[]): Promise<void> {
    const results = await Promise.allSettled(refs.map((imageRef) => deleteObject(imageRef)));
    results.forEach((result) => {
      if (result.status === 'rejected') {
        console.error('An unused tenant request photo could not be deleted:', result.reason);
      }
    });
  }
}
