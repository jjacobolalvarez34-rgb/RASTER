// Descargas directas desde las versiones publicadas en GitHub (para cuando el sitio se compila sin
// los instaladores, como en Cloudflare). "Descargar" baja el archivo de una vez, sin abrir GitHub.
//
// Ojo: no se usa /releases/latest. En el mismo repositorio vive la publicación "juegos" (el
// catálogo de la tienda), y si es la más reciente GitHub la toma como "la última". Se busca la
// versión más nueva que de verdad trae los instaladores de RASTER.

export interface GithubAsset {
  name: string;
  size: number;
  browser_download_url: string;
}

export interface GithubRelease {
  tag_name: string;
  draft: boolean;
  prerelease: boolean;
  assets: GithubAsset[];
}

export interface DirectFile {
  url: string;
  name: string;
  mb: number;
}

/** Enlace directo a un archivo de una versión, sin preguntarle nada a GitHub (el de respaldo). */
export function directUrl(repo: string, version: string, file: string): string {
  return `https://github.com/${repo}/releases/download/${encodeURIComponent(version)}/${encodeURIComponent(file)}`;
}

/**
 * De la lista de versiones publicadas, la más nueva (GitHub las da de más nueva a más vieja) que
 * trae instaladores de RASTER, y para cada archivo de la página (nombrado con `version`) su par en
 * esa versión: mismo nombre con el número de esa versión.
 */
export function pickFiles(releases: GithubRelease[], files: string[], version: string): { version: string; files: Map<string, DirectFile> } | null {
  const prefix = `RASTER-${version}`;
  for (const r of releases) {
    if (r.draft || r.prerelease) continue;
    const ours = r.assets.filter((a) => /^RASTER-.+\.(exe|apk)$/.test(a.name));
    if (!ours.length) continue;
    const ver = ours[0]!.name.replace(/^RASTER-/, '').replace(/-(instalador|portable|celular-64bits|proyector-32bits|universal)\.(exe|apk)$/, '');
    const out = new Map<string, DirectFile>();
    for (const file of files) {
      const name = file.startsWith(prefix) ? `RASTER-${ver}${file.slice(prefix.length)}` : file;
      const asset = ours.find((a) => a.name === name);
      if (asset) out.set(file, { url: asset.browser_download_url, name: asset.name, mb: Math.round(asset.size / 1e5) / 10 });
    }
    return { version: ver, files: out };
  }
  return null;
}
