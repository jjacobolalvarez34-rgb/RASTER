import { describe, expect, it } from 'vitest';
import { directUrl, pickFiles, type GithubRelease } from './releases.ts';

const asset = (name: string) => ({ name, size: 115_000_000, browser_download_url: `https://dl/${name}` });
const release = (tag: string, names: string[], extra: Partial<GithubRelease> = {}): GithubRelease => ({ tag_name: tag, draft: false, prerelease: false, assets: names.map(asset), ...extra });

describe('descargas directas', () => {
  const files = ['RASTER-0.5.1-instalador.exe', 'RASTER-0.5.1-universal.apk'];

  it('salta la publicación "juegos" aunque sea la más reciente', () => {
    const got = pickFiles([release('juegos', ['catalogo.json', 'pulso-1.1.1.zip']), release('0.5.1', files)], files, '0.5.1');
    expect(got?.version).toBe('0.5.1');
    expect(got?.files.get('RASTER-0.5.1-instalador.exe')?.url).toBe('https://dl/RASTER-0.5.1-instalador.exe');
    expect(got?.files.get('RASTER-0.5.1-universal.apk')?.mb).toBe(115);
  });

  it('si hay una versión más nueva publicada que la del sitio, baja esa', () => {
    const got = pickFiles([release('0.6.0', ['RASTER-0.6.0-instalador.exe']), release('0.5.1', files)], files, '0.5.1');
    expect(got?.version).toBe('0.6.0');
    expect(got?.files.get('RASTER-0.5.1-instalador.exe')?.name).toBe('RASTER-0.6.0-instalador.exe');
    expect(got?.files.has('RASTER-0.5.1-universal.apk')).toBe(false);
  });

  it('no toma borradores ni versiones de prueba', () => {
    const got = pickFiles([release('0.6.0', ['RASTER-0.6.0-instalador.exe'], { prerelease: true }), release('0.5.1', files)], files, '0.5.1');
    expect(got?.version).toBe('0.5.1');
    expect(pickFiles([], files, '0.5.1')).toBeNull();
  });

  it('el enlace de respaldo va directo al archivo', () => {
    expect(directUrl('cuenta/RASTER', '0.5.1', 'RASTER-0.5.1-instalador.exe')).toBe('https://github.com/cuenta/RASTER/releases/download/0.5.1/RASTER-0.5.1-instalador.exe');
  });
});
