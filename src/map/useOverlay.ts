import { useCallback, useEffect, useMemo, useState } from 'react';
import { fitImage, type Bounds, type OverlayImage } from './overlay';

/** The overlay image lives in this browser's IndexedDB: it can be several megabytes, too big for local storage. */
const DB = 'arbalest-site-plan';
const STORE = 'overlay';
const KEY = 'current';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const req = fn(db.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => resolve(req.result as T);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

export interface OverlayView {
  url: string;
  bounds: Bounds;
  opacity: number;
  credit: string;
}

export interface OverlayState {
  image: OverlayImage | null;
  /** What the map and the export draw, or null when there is no image or it is hidden. */
  view: OverlayView | null;
  save: (image: OverlayImage) => void;
  update: (patch: Partial<Pick<OverlayImage, 'opacity' | 'visible' | 'credit'>>) => void;
  remove: () => void;
  error: string;
}

export function useOverlay(): OverlayState {
  const [image, setImage] = useState<OverlayImage | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (typeof indexedDB === 'undefined') return;
    run<OverlayImage | undefined>('readonly', (s) => s.get(KEY)).then(
      (img) => {
        if (img) setImage(img);
      },
      () => setError('Your image could not be loaded from this browser’s storage.'),
    );
  }, []);

  const persist = useCallback((img: OverlayImage | null) => {
    setImage(img);
    if (typeof indexedDB === 'undefined') return;
    run('readwrite', (s) => (img ? s.put(img, KEY) : s.delete(KEY))).then(
      () => setError(''),
      () => setError('Your image is shown but could not be saved in this browser, so it will be gone after a reload.'),
    );
  }, []);

  const save = useCallback((img: OverlayImage) => persist(img), [persist]);
  const update = useCallback(
    (patch: Partial<Pick<OverlayImage, 'opacity' | 'visible' | 'credit'>>) => {
      if (image) persist({ ...image, ...patch });
    },
    [image, persist],
  );
  const remove = useCallback(() => persist(null), [persist]);

  // One object URL per image blob, released when the image changes.
  const blob = image?.blob;
  const url = useMemo(() => (blob ? URL.createObjectURL(blob) : ''), [blob]);
  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url);
  }, [url]);

  const view = useMemo<OverlayView | null>(() => {
    if (!image || !image.visible || !url) return null;
    const r = fitImage(image.width, image.height, image.a, image.b);
    if (!r.ok) return null;
    return { url, bounds: r.fit.bounds, opacity: image.opacity, credit: image.credit };
  }, [image, url]);

  return { image, view, save, update, remove, error };
}
