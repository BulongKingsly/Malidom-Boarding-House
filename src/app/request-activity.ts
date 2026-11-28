export interface RequestActivity {
  status: string;
  updatedAt: string;
  actor: 'Tenant' | 'Admin';
  message?: string;
  imageUrls?: string[];
}
