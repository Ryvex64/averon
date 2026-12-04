import { TRACKER_GLOBAL, type TextureTask } from './plan';
import type { LoadingTracker, LoadingSnapshot } from './tracker';

const NONE: LoadingSnapshot = { progress: 1, stage: 0, complete: true, failed: [] };

/** Stands in when there is no loading screen (another page, or its script never ran): ignores reports. */
const IDLE: LoadingTracker = {
  add() {},
  bytes() {},
  done() {},
  fail() {},
  skip() {},
  snapshot: () => NONE,
  tasks: () => [],
  subscribe: () => () => {},
  released: Promise.resolve(),
  release() {},
};

/**
 * The page's loading tracker, installed by the loading screen's inline script before any of the
 * page's own code ran (see ./screen.ts). Report to it what the first screen is waiting for, by the
 * ids in ./plan.ts.
 */
export function loadingTracker(): LoadingTracker {
  if (typeof window === 'undefined') return IDLE;
  return (window as unknown as Record<string, LoadingTracker | undefined>)[TRACKER_GLOBAL] ?? IDLE;
}

/**
 * Resolves once the loading screen has gone (straight away if there is none): the moment to start
 * loading what the first screen doesn't need, so it doesn't compete with what it does.
 */
export function afterLoadingScreen(): Promise<void> {
  return loadingTracker().released;
}

/** Downloads in flight, by URL: Strict Mode runs effects twice in development, and this keeps it to one request. */
const downloads = new Map<string, Promise<Blob>>();

/** Fetches `url`, reporting the bytes to `task` as they arrive. */
async function read(url: string, task: string): Promise<Blob> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  // With compression, Content-Length counts the bytes on the wire, not the ones read here.
  const encoding = response.headers.get('content-encoding');
  const total = encoding && encoding !== 'identity' ? 0 : Number(response.headers.get('content-length')) || 0;
  if (!response.body || total === 0) return response.blob();

  const tracker = loadingTracker();
  tracker.bytes(task, 0, total);
  const reader = response.body.getReader();
  const parts: BlobPart[] = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    received += value.byteLength;
    tracker.bytes(task, received, total);
  }
  return new Blob(parts, { type: response.headers.get('content-type') ?? '' });
}

/**
 * Downloads and decodes an image for a first-screen texture. The download reports its bytes to the
 * loading screen as they arrive and settles `task.download`; a failure also settles `task.upload`,
 * which can then never happen. The caller reports `task.upload` once the image is on the GPU.
 * Rejects if the image can't be loaded or decoded.
 */
export async function fetchTextureImage(url: string, task: TextureTask): Promise<HTMLImageElement> {
  const tracker = loadingTracker();
  try {
    let blob = downloads.get(url);
    if (!blob) {
      blob = read(url, task.download).finally(() => downloads.delete(url));
      downloads.set(url, blob);
    }
    const objectUrl = URL.createObjectURL(await blob);
    tracker.done(task.download);
    try {
      const image = new Image();
      image.decoding = 'async';
      image.src = objectUrl;
      await image.decode();
      return image;
    } finally {
      // A decoded image keeps its pixels: the URL is no longer needed
      URL.revokeObjectURL(objectUrl);
    }
  } catch (error) {
    tracker.fail(task.download, error);
    tracker.fail(task.upload, error);
    throw error;
  }
}
