'use server';
import { requireStaff } from '@/lib/auth/authorize';
import { cloudinaryConfig, signedUpload } from './cloudinary';

export async function signUploadAction() {
  await requireStaff('products.write');
  const config = cloudinaryConfig();
  return config ? signedUpload(config, 'buyzen/products') : null;
}
