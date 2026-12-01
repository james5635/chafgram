/**
 * Web upload caps (FR-5.1): images are hard-capped at 20 MB (the backend's own
 * limit, so the user fails fast instead of getting a backend 413), and any
 * file on the web route is capped at 25 MiB. Larger videos remain uploadable
 * by API/native clients straight against the backend.
 */
export const MAX_IMAGE_BYTES = 20 * 1024 * 1024
export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024

export function uploadLimitFor(fileType: string): { maxBytes: number; message: string } {
  return fileType.startsWith('image/')
    ? { maxBytes: MAX_IMAGE_BYTES, message: 'Images are limited to 20 MB' }
    : { maxBytes: MAX_UPLOAD_BYTES, message: 'File exceeds the 25 MiB upload limit' }
}

export interface MediaUploadResult {
  id: string
  kind: string
  status: string
}

export interface MediaUploadProgress {
  loaded: number
  total: number
  percentage: number | null
}
