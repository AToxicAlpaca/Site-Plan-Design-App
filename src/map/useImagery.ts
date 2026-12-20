import type L from 'leaflet';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { googleSession, googleTileUrl, googleViewport, loadGoogleKey, saveGoogleKey, type GoogleSession, type Viewport } from './google';
import { DEFAULT_IMAGERY, imageryById, specFor, type ImageryId, type TileSpec } from './imagery';

const STORE = 'imagery';

export interface ImageryState {
  id: ImageryId;
  setId: (id: ImageryId) => void;
  /** What the map is drawing. While Google is not ready this is Esri, and `fallback` is true. */
  tiles: TileSpec | null;
  fallback: boolean;
  googleKey: string;
  setGoogleKey: (key: string) => void;
  googleState: 'no-key' | 'loading' | 'ready' | 'error';
  googleError: string;
}

/** The chosen imagery, kept in this browser (not in the plan), and the Google session when it is chosen. */
export function useImagery(map: L.Map | null): ImageryState {
  const [id, setIdState] = useState<ImageryId>(() => imageryById(localStorage.getItem(STORE) ?? DEFAULT_IMAGERY).id);
  const [googleKey, setKeyState] = useState(loadGoogleKey);
  const [session, setSession] = useState<GoogleSession | null>(null);
  const [error, setError] = useState<{ key: string; message: string } | null>(null);
  const [view, setView] = useState<(Viewport & { session: string }) | null>(null);

  const setId = useCallback((next: ImageryId) => {
    localStorage.setItem(STORE, next);
    setIdState(next);
  }, []);

  const setGoogleKey = useCallback((key: string) => {
    const k = key.trim();
    saveGoogleKey(k);
    setKeyState(k);
    setSession(null);
    setError(null);
  }, []);

  const wantGoogle = id === 'google' && Boolean(googleKey);
  const liveSession = session && session.key === googleKey ? session : null;
  const failed = error && error.key === googleKey ? error.message : '';

  // Start (or reuse) a Google session once Google is chosen and there is a key.
  useEffect(() => {
    if (!wantGoogle || liveSession || failed) return;
    const ac = new AbortController();
    googleSession(googleKey, ac.signal).then(
      (s) => setSession(s),
      (e: Error) => {
        if (!ac.signal.aborted) setError({ key: googleKey, message: e.message });
      },
    );
    return () => ac.abort();
  }, [wantGoogle, liveSession, failed, googleKey]);

  // Google's copyright text and deepest zoom depend on the view, so ask again after each pan or zoom.
  useEffect(() => {
    if (id !== 'google' || !liveSession || !map) return;
    let ac: AbortController | null = null;
    let timer = 0;
    const ask = () => {
      ac?.abort();
      ac = new AbortController();
      const b = map.getBounds();
      const signal = ac.signal;
      googleViewport(liveSession, map.getZoom(), { north: b.getNorth(), south: b.getSouth(), east: b.getEast(), west: b.getWest() }, signal).then(
        (v) => setView({ ...v, session: liveSession.session }),
        (e: Error) => {
          if (!signal.aborted) setError({ key: liveSession.key, message: e.message });
        },
      );
    };
    const later = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(ask, 400);
    };
    later();
    map.on('moveend', later);
    return () => {
      map.off('moveend', later);
      window.clearTimeout(timer);
      ac?.abort();
    };
  }, [id, liveSession, map]);

  const tiles = useMemo<TileSpec | null>(() => {
    if (id !== 'google') return specFor(imageryById(id));
    if (!liveSession || failed) return specFor(imageryById('esri'));
    const v = view && view.session === liveSession.session ? view : null;
    const maxNativeZoom = Math.min(22, v?.maxZoom ?? 19);
    return {
      id: 'google',
      key: `google|${liveSession.session}|${maxNativeZoom}`,
      url: googleTileUrl(liveSession),
      maxNativeZoom,
      attribution: v?.copyright ? `Google Maps | ${v.copyright}` : 'Google Maps',
      exportable: false,
    };
  }, [id, liveSession, failed, view]);

  return {
    id,
    setId,
    tiles,
    fallback: id === 'google' && tiles?.id !== 'google',
    googleKey,
    setGoogleKey,
    googleState: !googleKey ? 'no-key' : failed ? 'error' : liveSession ? 'ready' : 'loading',
    googleError: failed,
  };
}
