import { deleteObject, getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { storage } from '../lib/firebase';
import { generateRandomCode } from '../lib/utils';
import { FIELD_LIMITS, type PropertyImage } from '../types';

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export function validateImageFile(file: File): string | null {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    return `"${file.name}" is not a supported image format. Upload JPEG, PNG, or WebP images only.`;
  }
  if (file.size <= 0) {
    return `"${file.name}" appears to be empty.`;
  }
  if (file.size > FIELD_LIMITS.maxImageBytes) {
    return `"${file.name}" exceeds the 5 MB file size limit.`;
  }
  return null;
}

async function compressImageIfNeeded(file: File): Promise<{ blob: Blob; contentType: string; ext: string }> {
  const fallbackExt = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';

  if (typeof document === 'undefined' || file.size < 250 * 1024) {
    return { blob: file, contentType: file.type, ext: fallbackExt };
  }

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxWidth = 1600;
      const scale = img.width > maxWidth ? maxWidth / img.width : 1;
      const targetWidth = Math.round(img.width * scale);
      const targetHeight = Math.round(img.height * scale);

      const canvas = document.createElement('canvas');
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ blob: file, contentType: file.type, ext: fallbackExt });
        return;
      }

      ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
      const outputMime = file.type === 'image/png' ? 'image/webp' : 'image/jpeg';
      const outputExt = outputMime === 'image/webp' ? 'webp' : 'jpg';

      canvas.toBlob(
        (compressed) => {
          if (compressed && compressed.size < file.size) {
            resolve({ blob: compressed, contentType: outputMime, ext: outputExt });
          } else {
            resolve({ blob: file, contentType: file.type, ext: fallbackExt });
          }
        },
        outputMime,
        0.82
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve({ blob: file, contentType: file.type, ext: fallbackExt });
    };

    img.src = objectUrl;
  });
}

export async function uploadPropertyImage(params: {
  agentId: string;
  propertyFolderId: string;
  file: File;
  onProgress?: (percent: number) => void;
}): Promise<PropertyImage> {
  const validationError = validateImageFile(params.file);
  if (validationError) {
    throw new Error(validationError);
  }

  const { blob, contentType, ext } = await compressImageIfNeeded(params.file);
  if (blob.size > FIELD_LIMITS.maxImageBytes) {
    throw new Error(`"${params.file.name}" remains larger than 5 MB after compression.`);
  }

  const uniqueName = `${Date.now()}_${generateRandomCode(6)}.${ext}`;
  const storagePath = `properties/${params.agentId}/${params.propertyFolderId}/${uniqueName}`;
  const storageRef = ref(storage, storagePath);

  const uploadTask = uploadBytesResumable(storageRef, blob, {
    contentType,
    cacheControl: 'public,max-age=31536000',
  });

  const url = await new Promise<string>((resolve, reject) => {
    uploadTask.on(
      'state_changed',
      (snapshot) => {
        if (snapshot.totalBytes > 0 && params.onProgress) {
          const pct = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
          params.onProgress(pct);
        }
      },
      (err) => reject(err),
      async () => {
        try {
          const downloadUrl = await getDownloadURL(uploadTask.snapshot.ref);
          resolve(downloadUrl);
        } catch (err) {
          reject(err);
        }
      }
    );
  });

  return {
    url,
    storagePath,
    name: params.file.name.slice(0, 120),
  };
}

export async function uploadAgentAvatar(params: {
  agentId: string;
  file: File;
  onProgress?: (percent: number) => void;
}): Promise<string> {
  const validationError = validateImageFile(params.file);
  if (validationError) {
    throw new Error(validationError);
  }

  const { blob, contentType, ext } = await compressImageIfNeeded(params.file);
  const storagePath = `avatars/${params.agentId}/avatar_${Date.now()}.${ext}`;
  const storageRef = ref(storage, storagePath);

  const uploadTask = uploadBytesResumable(storageRef, blob, {
    contentType,
    cacheControl: 'public,max-age=31536000',
  });

  return new Promise<string>((resolve, reject) => {
    uploadTask.on(
      'state_changed',
      (snapshot) => {
        if (snapshot.totalBytes > 0 && params.onProgress) {
          params.onProgress(Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100));
        }
      },
      (err) => reject(err),
      async () => {
        try {
          resolve(await getDownloadURL(uploadTask.snapshot.ref));
        } catch (err) {
          reject(err);
        }
      }
    );
  });
}

export async function deleteStorageAsset(storagePath: string): Promise<void> {
  if (!storagePath || !storagePath.trim()) return;
  try {
    await deleteObject(ref(storage, storagePath));
  } catch (error) {
    // Ignore already-deleted assets during cleanup
    const msg = error instanceof Error ? error.message : String(error);
    if (!msg.includes('storage/object-not-found')) {
      console.warn('Storage delete warning:', msg);
    }
  }
}
