import { afterEach, describe, expect, it, vi } from 'vitest';
import { googleSession, googleTileUrl, googleViewport } from './google';
import { IMAGERY, imageryById, specFor, tileUrl } from './imagery';

describe('imagery sources', () => {
  it('fills tile templates in either axis order', () => {
    expect(tileUrl('https://a/{z}/{y}/{x}', 17, 35734, 45567)).toBe('https://a/17/45567/35734');
    expect(tileUrl('https://a/{z}/{x}/{y}.jpg', 3, 1, 2)).toBe('https://a/3/1/2.jpg');
  });

  it('falls back to the first source for an unknown id', () => {
    expect(imageryById('nope').id).toBe('esri');
  });

  it('gives every keyless source a ready tile spec and Google none until it has a session', () => {
    for (const s of IMAGERY) {
      const spec = specFor(s);
      if (s.needsKey) expect(spec).toBeNull();
      else expect(spec?.url).toContain('{z}');
    }
    expect(specFor(imageryById('google'))).toBeNull();
    expect(imageryById('google').exportable).toBe(false);
  });
});

describe('Google Map Tiles API', () => {
  afterEach(() => vi.unstubAllGlobals());

  const memoryStorage = () => {
    const m = new Map<string, string>();
    return {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => void m.set(k, v),
      removeItem: (k: string) => void m.delete(k),
    };
  };

  it('creates a satellite session once and reuses it', async () => {
    vi.stubGlobal('localStorage', memoryStorage());
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ session: 'S1', expiry: String(Math.floor(Date.now() / 1000) + 14 * 86400) })),
    );
    vi.stubGlobal('fetch', fetchMock);
    const a = await googleSession('KEY');
    const b = await googleSession('KEY');
    expect(a.session).toBe('S1');
    expect(b.session).toBe('S1');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://tile.googleapis.com/v1/createSession?key=KEY');
    expect(JSON.parse(String(init.body)).mapType).toBe('satellite');
    expect(googleTileUrl(a)).toBe('https://tile.googleapis.com/v1/2dtiles/{z}/{x}/{y}?session=S1&key=KEY');
  });

  it('reports Google’s error message for a bad key', async () => {
    vi.stubGlobal('localStorage', memoryStorage());
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ error: { message: 'API key not valid.' } }), { status: 400 }));
    await expect(googleSession('BAD')).rejects.toThrow('API key not valid.');
  });

  it('reads the copyright and the deepest zoom at the view centre', async () => {
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          copyright: 'Imagery ©2026 Airbus',
          maxZoomRects: [
            { maxZoom: 18, north: 49, south: 47, east: -81, west: -83 },
            { maxZoom: 20, north: 10, south: 0, east: 10, west: 0 },
          ],
        }),
      ),
    );
    vi.stubGlobal('fetch', fetchMock);
    const v = await googleViewport({ key: 'K', session: 'S', expiry: 0 }, 17.4, { north: 48, south: 47.98, east: -81.84, west: -81.86 });
    expect(v).toEqual({ copyright: 'Imagery ©2026 Airbus', maxZoom: 18 });
    const url = new URL((fetchMock.mock.calls[0] as unknown as [string])[0]);
    expect(url.pathname).toBe('/tile/v1/viewport');
    expect(url.searchParams.get('zoom')).toBe('17');
  });
});
