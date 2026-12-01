export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024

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
