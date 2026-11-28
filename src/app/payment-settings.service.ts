import { Injectable, Injector, inject, runInInjectionContext } from '@angular/core';
import {
  Firestore,
  collection,
  collectionData,
  doc,
  getDoc,
  query,
  serverTimestamp,
  setDoc,
  where
} from '@angular/fire/firestore';
import {
  Storage,
  deleteObject,
  getDownloadURL,
  ref as storageRef,
  uploadBytes
} from '@angular/fire/storage';
import { Observable, throwError } from 'rxjs';
import { AuthService } from './auth.service';

export type PaymentMethodId = 'gcash' | 'bank';

export interface PaymentMethodSettings {
  id: PaymentMethodId;
  enabled: boolean;
  qrImageUrl?: string | null;
  qrImagePath?: string | null;
  accountName?: string;
  mobileNumber?: string;
  bankName?: string;
  accountHolderName?: string;
  accountNumber?: string;
  instructions?: string;
  updatedAt?: unknown;
  updatedBy?: string;
}

export interface PaymentSettingsInput {
  enabled: boolean;
  accountName?: string;
  mobileNumber?: string;
  bankName?: string;
  accountHolderName?: string;
  accountNumber?: string;
  instructions: string;
}

export const MAX_PAYMENT_QR_IMAGE_SIZE = 5 * 1024 * 1024;
const allowedQrImageTypes = new Set(['image/png', 'image/jpeg', 'image/webp']);

@Injectable({ providedIn: 'root' })
export class PaymentSettingsService {
  private readonly firestore = inject(Firestore, { optional: true });
  private readonly storage = inject(Storage, { optional: true });
  private readonly auth = inject(AuthService);
  private readonly injector = inject(Injector);

  watchEnabledSettings(): Observable<PaymentMethodSettings[]> {
    const firestore = this.firestore;
    if (!firestore) {
      return throwError(() => new Error('Firebase Firestore is not configured.'));
    }
    return runInInjectionContext(this.injector, () =>
      collectionData(
        query(
          collection(firestore, 'paymentSettings'),
          where('enabled', '==', true)
        ),
        { idField: 'id' }
      )
    ) as Observable<PaymentMethodSettings[]>;
  }

  async loadAdminSettings(): Promise<Partial<Record<PaymentMethodId, PaymentMethodSettings>>> {
    await this.requireAdministrator();
    const firestore = this.firestore;
    if (!firestore) {
      throw new Error('Firebase Firestore is not configured.');
    }

    const snapshots = runInInjectionContext(this.injector, () => Promise.all([
      getDoc(doc(firestore, 'paymentSettings', 'gcash')),
      getDoc(doc(firestore, 'paymentSettings', 'bank'))
    ]));
    const [gcashSnapshot, bankSnapshot] = await snapshots;
    return {
      ...(gcashSnapshot.exists()
        ? { gcash: { ...gcashSnapshot.data(), id: 'gcash' } as PaymentMethodSettings }
        : {}),
      ...(bankSnapshot.exists()
        ? { bank: { ...bankSnapshot.data(), id: 'bank' } as PaymentMethodSettings }
        : {})
    };
  }

  async saveMethod(
    method: PaymentMethodId,
    input: PaymentSettingsInput,
    imageFile: File | null,
    removeImage: boolean
  ): Promise<PaymentMethodSettings> {
    const user = await this.requireAdministrator();
    const firestore = this.firestore;
    if (!firestore) {
      throw new Error('Firebase Firestore is not configured.');
    }
    if (imageFile) {
      this.validateQrImageFile(imageFile);
    }
    const normalized = this.normalizeInput(method, input);
    const methodRef = runInInjectionContext(this.injector, () =>
      doc(firestore, 'paymentSettings', method)
    );
    const existingSnapshot = await runInInjectionContext(this.injector, () =>
      getDoc(methodRef)
    );
    const existing = existingSnapshot.exists()
      ? existingSnapshot.data() as PaymentMethodSettings
      : undefined;
    if (removeImage && existing?.qrImagePath && !this.storage) {
      throw new Error('Firebase Storage is not configured, so the existing QR image cannot be removed.');
    }

    let qrImageUrl = existing?.qrImageUrl ?? null;
    let qrImagePath = existing?.qrImagePath ?? null;
    let uploadedRef: ReturnType<typeof storageRef> | null = null;
    if (imageFile) {
      if (!this.storage) {
        throw new Error('Firebase Storage is not configured.');
      }
      const extension = this.imageExtension(imageFile.type);
      const path = `payment-methods/${method}/${crypto.randomUUID()}.${extension}`;
      uploadedRef = storageRef(this.storage, path);
      try {
        const upload = await uploadBytes(uploadedRef, imageFile, {
          contentType: imageFile.type
        });
        uploadedRef = upload.ref;
        qrImageUrl = await getDownloadURL(uploadedRef);
        qrImagePath = path;
      } catch (error) {
        if (uploadedRef) {
          await this.deleteAfterFailure(uploadedRef);
        }
        throw error;
      }
    } else if (removeImage) {
      qrImageUrl = null;
      qrImagePath = null;
    }

    try {
      await setDoc(methodRef, {
        ...normalized,
        qrImageUrl,
        qrImagePath,
        updatedAt: serverTimestamp(),
        updatedBy: user.id
      });
    } catch (error) {
      if (uploadedRef) {
        await this.deleteAfterFailure(uploadedRef);
      }
      throw error;
    }

    if (existing?.qrImagePath && existing.qrImagePath !== qrImagePath && this.storage) {
      try {
        await deleteObject(storageRef(this.storage, existing.qrImagePath));
      } catch (error) {
        console.error('The previous payment QR image could not be removed:', error);
        throw new Error('Payment settings were saved, but the previous QR image could not be removed.');
      }
    }
    return {
      id: method,
      enabled: normalized.enabled,
      ...(method === 'gcash'
        ? {
          accountName: normalized.accountName,
          mobileNumber: normalized.mobileNumber
        }
        : {
          bankName: normalized.bankName,
          accountHolderName: normalized.accountHolderName,
          accountNumber: normalized.accountNumber
        }),
      instructions: normalized.instructions,
      qrImageUrl,
      qrImagePath,
      updatedBy: user.id
    };
  }

  validateQrImageFile(file: File): void {
    if (!allowedQrImageTypes.has(file.type)) {
      throw new Error('Choose a PNG, JPG, JPEG, or WEBP image.');
    }
    if (file.size <= 0 || file.size > MAX_PAYMENT_QR_IMAGE_SIZE) {
      throw new Error('The QR image must be no larger than 5 MB.');
    }
  }

  private normalizeInput(
    method: PaymentMethodId,
    input: PaymentSettingsInput
  ): PaymentSettingsInput {
    const instructions = input.instructions.trim();
    if (instructions.length > 500) {
      throw new Error('Payment instructions must be 500 characters or fewer.');
    }
    if (method === 'gcash') {
      const accountName = input.accountName?.trim() ?? '';
      const mobileNumber = input.mobileNumber?.trim() ?? '';
      if (input.enabled && (!accountName || !mobileNumber)) {
        throw new Error('Enter the GCash account name and mobile number before enabling GCash.');
      }
      return { enabled: input.enabled, accountName, mobileNumber, instructions };
    }

    const bankName = input.bankName?.trim() ?? '';
    const accountHolderName = input.accountHolderName?.trim() ?? '';
    const accountNumber = input.accountNumber?.trim() ?? '';
    if (input.enabled && (!bankName || !accountHolderName || !accountNumber)) {
      throw new Error('Enter the bank name, account holder, and account number before enabling Bank Transfer.');
    }
    return { enabled: input.enabled, bankName, accountHolderName, accountNumber, instructions };
  }

  private imageExtension(contentType: string): string {
    switch (contentType) {
      case 'image/png':
        return 'png';
      case 'image/jpeg':
        return 'jpg';
      case 'image/webp':
        return 'webp';
      default:
        throw new Error('Choose a PNG, JPG, JPEG, or WEBP image.');
    }
  }

  private async requireAdministrator() {
    const user = await this.auth.getCurrentUserWhenReady();
    if (!user || user.role !== 'admin' || user.accountStatus !== 'active') {
      throw new Error('An active administrator account is required to manage payment settings.');
    }
    return user;
  }

  private async deleteAfterFailure(imageRef: ReturnType<typeof storageRef>): Promise<void> {
    try {
      await deleteObject(imageRef);
    } catch (error) {
      console.error('An unused payment QR image could not be removed:', error);
    }
  }
}
