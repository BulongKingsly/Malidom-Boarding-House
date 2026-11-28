import { Injectable, inject } from '@angular/core';
import {
  Storage,
  getDownloadURL,
  ref as storageRef,
  uploadBytes
} from '@angular/fire/storage';
import { AuthService } from './auth.service';

export const MAX_PAYMENT_PROOF_SIZE = 5 * 1024 * 1024;
const allowedPaymentProofTypes = new Set(['image/png', 'image/jpeg', 'image/webp']);

export interface UploadedTenantPaymentProof {
  imagePath: string;
  imageUrl: string;
}

@Injectable({ providedIn: 'root' })
export class TenantPaymentProofService {
  private readonly storage = inject(Storage, { optional: true });
  private readonly auth = inject(AuthService);

  validateFile(file: File): void {
    if (!allowedPaymentProofTypes.has(file.type)) {
      throw new Error('Choose a PNG, JPG, JPEG, or WEBP proof photo.');
    }
    if (file.size <= 0 || file.size > MAX_PAYMENT_PROOF_SIZE) {
      throw new Error('The proof photo must be larger than 0 bytes and no larger than 5 MB.');
    }
  }

  async upload(tenantId: string, file: File): Promise<UploadedTenantPaymentProof> {
    const user = this.auth.getCurrentUser();
    if (!user || user.role !== 'tenant' || user.accountStatus !== 'active' || user.id !== tenantId) {
      throw new Error('Sign in with your active tenant account to upload proof of payment.');
    }
    this.validateFile(file);
    if (!this.storage) {
      throw new Error('Firebase Storage is not configured.');
    }

    const extension = file.type === 'image/png'
      ? 'png'
      : file.type === 'image/webp'
        ? 'webp'
        : 'jpg';
    const imageRef = storageRef(
      this.storage,
      `tenant-payment-proofs/${tenantId}/${crypto.randomUUID()}.${extension}`
    );
    const uploaded = await uploadBytes(imageRef, file, { contentType: file.type });
    return {
      imagePath: uploaded.ref.fullPath,
      imageUrl: await getDownloadURL(uploaded.ref)
    };
  }
}
