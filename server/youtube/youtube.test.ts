import { describe, expect, it } from 'vitest';
import { fileName, isVideoId, isYoutubeMedia, pickAudio } from './youtube.ts';

const G = 'https://rr4---sn-abc.googlevideo.com/videoplayback?x=1';

describe('convertidor de YouTube (PULSO, temporal)', () => {
  it('solo acepta ids de video de 11 letras', () => {
    expect(isVideoId('dQw4w9WgXcQ')).toBe(true);
    expect(isVideoId('dQw4w9WgXc')).toBe(false);
    expect(isVideoId('../../etc/x')).toBe(false);
    expect(isVideoId('https://x.y')).toBe(false);
    expect(isVideoId(null)).toBe(false);
  });

  it('solo baja de los servidores de video de YouTube, por https', () => {
    expect(isYoutubeMedia(G)).toBe(true);
    expect(isYoutubeMedia('http://rr4.googlevideo.com/v')).toBe(false);
    expect(isYoutubeMedia('https://googlevideo.com.malo.net/v')).toBe(false);
    expect(isYoutubeMedia('https://192.168.0.1/v')).toBe(false);
    expect(isYoutubeMedia('no es una dirección')).toBe(false);
  });

  it('elige el M4A de más calidad; sin M4A, el mejor WebM; nunca video ni otros servidores', () => {
    const formats = [
      { itag: 137, type: 'video/mp4; codecs="avc1"', bitrate: 4_000_000, url: G },
      { itag: 139, type: 'audio/mp4; codecs="mp4a.40.5"', bitrate: 50_000, clen: '1300000', url: G },
      { itag: 140, type: 'audio/mp4; codecs="mp4a.40.2"', bitrate: 130_000, clen: '3400000', url: G },
      { itag: 251, type: 'audio/webm; codecs="opus"', bitrate: 136_000, clen: '3400000', url: G },
      { itag: 999, type: 'audio/mp4', bitrate: 900_000, url: 'https://malo.net/a' },
    ];
    expect(pickAudio(formats)).toMatchObject({ itag: 140, mime: 'audio/mp4' });
    expect(pickAudio(formats.filter((f) => f.itag !== 139 && f.itag !== 140))).toMatchObject({ itag: 251, mime: 'audio/webm' });
    expect(pickAudio([formats[0]])).toBeNull();
    expect(pickAudio('nada')).toBeNull();
  });

  it('nombre de archivo sin caracteres peligrosos', () => {
    expect(fileName('Artista - Canción (Video Oficial)', 'audio/mp4')).toBe('Artista - Canción (Video Oficial).m4a');
    expect(fileName('a/b\\c:d*e?"f<g>h|i', 'audio/webm')).toBe('abcdefghi.webm');
    expect(fileName('   ', 'audio/mp4')).toBe('cancion.m4a');
  });
});
