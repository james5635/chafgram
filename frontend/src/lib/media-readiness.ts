/**
 * Wait until an uploaded asset finishes asynchronous processing (videos are
 * transcoded after the upload response) so it can be attached to a story.
 * Throws for a failed/deleted asset or when the attempt budget runs out.
 */
export interface MediaReadinessOptions {
  maxAttempts?: number
  intervalMs?: number
  sleep?: (ms: number) => Promise<void>
}

export async function waitForMediaReady(
  fetchStatus: (id: string) => Promise<string>,
  id: string,
  options: MediaReadinessOptions = {},
): Promise<void> {
  const {
    maxAttempts = 80,
    intervalMs = 1500,
    sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)),
  } = options

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const status = (await fetchStatus(id)).toUpperCase()
    if (status === 'READY') return
    if (status === 'FAILED' || status === 'DELETED') {
      throw new Error(`Media ${status.toLowerCase()}`)
    }
    if (attempt + 1 < maxAttempts) await sleep(intervalMs)
  }
  throw new Error('Media processing timed out')
}
