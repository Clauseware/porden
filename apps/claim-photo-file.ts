import type { ClaimPhotoUpload } from '@porden/contracts/delivery-claims';

const LIMIT = 1_000_000;

function photoType(value: string): ClaimPhotoUpload['contentType'] | undefined {
  if (value === 'image/jpeg' || value === 'image/png' || value === 'image/webp') return value;
  return undefined;
}

export async function photoUploadBody(file: File, handoffId?: string): Promise<ClaimPhotoUpload> {
  const contentType = photoType(file.type);
  if (!contentType || file.size === 0 || file.size > LIMIT) throw new Error('PHOTO_INVALID');
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return {
    contentType,
    imageBase64: btoa(binary),
    ...(handoffId ? { handoffId } : {}),
  };
}
