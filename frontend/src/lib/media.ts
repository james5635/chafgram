/** Map a picked file to the post type expected by the backend. */
export function postTypeFor(file: File): 'PHOTO' | 'VIDEO' {
  return file.type.startsWith('video/') ? 'VIDEO' : 'PHOTO'
}
