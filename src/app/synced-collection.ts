import { inject, Injector, runInInjectionContext } from '@angular/core';
import { Auth, onAuthStateChanged } from '@angular/fire/auth';
import {
  Firestore,
  collection,
  collectionData,
  doc,
  getDoc,
  query,
  setDoc,
  updateDoc,
  writeBatch,
  where
} from '@angular/fire/firestore';
import { BehaviorSubject, Observable, Subscription } from 'rxjs';

/** A Firestore-backed, in-memory collection scoped to the signed-in user's access. */
export class SyncedCollection<T extends { id: string }> {
  private readonly auth = inject(Auth, { optional: true });
  private readonly injector = inject(Injector);
  private readonly subject = new BehaviorSubject<T[]>([]);
  private remoteSubscription?: Subscription;
  readonly items$: Observable<T[]> = this.subject.asObservable();

  constructor(
    private readonly firestore: Firestore | null,
    private readonly collectionName: string,
    _storageKey: string,
    private readonly ownerField: string,
    private readonly ownerValue: (email: string) => string
  ) {
    if (!this.auth || !this.firestore) {
      return;
    }

    onAuthStateChanged(this.auth, async (user) => {
      this.remoteSubscription?.unsubscribe();
      this.subject.next([]);
      const firestore = this.firestore;
      if (!user || !firestore) {
        return;
      }

      try {
        const profile = await runInInjectionContext(this.injector, () =>
          getDoc(doc(firestore, 'users', user.uid))
        );
        const recordsQuery = runInInjectionContext(this.injector, () => {
          const records = collection(firestore, this.collectionName);
          return profile.data()?.['role'] === 'admin'
            ? records
            : query(records, where(this.ownerField, '==', this.ownerValue(user.email ?? '')));
        });
        const records$ = runInInjectionContext(this.injector, () =>
          collectionData(recordsQuery, { idField: 'id' })
        );
        this.remoteSubscription = records$.subscribe({
          next: (items) => this.subject.next(items as T[]),
          error: (error) => console.error(`${this.collectionName} could not be loaded:`, error)
        });
      } catch (error) {
        console.error(`${this.collectionName} access could not be initialized:`, error);
      }
    });
  }

  get snapshot(): T[] {
    return this.subject.value;
  }

  upsert(item: T): void {
    const current = this.subject.value;
    const exists = current.some((entry) => entry.id === item.id);
    const next = exists
      ? current.map((entry) => (entry.id === item.id ? item : entry))
      : [...current, item];
    this.subject.next(next);
    void this.persistRemote(item);
  }

  patch(id: string, updates: Partial<Omit<T, 'id'>>): void {
    const current = this.subject.value;
    if (!current.some((entry) => entry.id === id)) {
      return;
    }

    this.subject.next(current.map((entry) =>
      entry.id === id ? { ...entry, ...updates } : entry
    ));
    void this.persistPatch(id, updates);
  }

  async removeMany(ids: readonly string[]): Promise<void> {
    if (ids.length === 0) {
      return;
    }
    const firestore = this.firestore;
    if (!firestore) {
      throw new Error(`${this.collectionName} cannot be deleted because Firestore is not configured.`);
    }

    for (let offset = 0; offset < ids.length; offset += 500) {
      const batch = writeBatch(firestore);
      ids.slice(offset, offset + 500).forEach((id) => {
        batch.delete(doc(firestore, this.collectionName, id));
      });
      await batch.commit();
    }

    const deletedIds = new Set(ids);
    this.subject.next(this.subject.value.filter((item) => !deletedIds.has(item.id)));
  }

  private async persistRemote(item: T): Promise<void> {
    if (!this.firestore) {
      console.error(`${this.collectionName} cannot be saved because Firestore is not configured.`);
      return;
    }

    try {
      const clean = JSON.parse(JSON.stringify(item));
      await setDoc(doc(this.firestore, this.collectionName, item.id), clean);
    } catch (error) {
      console.error(`${this.collectionName} record ${item.id} could not be saved:`, error);
    }
  }

  private async persistPatch(id: string, updates: Partial<Omit<T, 'id'>>): Promise<void> {
    const firestore = this.firestore;
    if (!firestore) {
      console.error(`${this.collectionName} cannot be updated because Firestore is not configured.`);
      return;
    }

    try {
      await updateDoc(doc(firestore, this.collectionName, id), updates);
    } catch (error) {
      console.error(`${this.collectionName} record ${id} could not be updated:`, error);
    }
  }
}
