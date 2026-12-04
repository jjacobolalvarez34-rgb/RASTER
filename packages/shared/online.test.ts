import { describe, expect, it } from 'vitest';
import { onlineConfig } from './online.ts';

describe('modo en línea (D-018)', () => {
  it('apagado si falta la dirección o la clave', () => {
    expect(onlineConfig({})).toBeNull();
    expect(onlineConfig({ RASTER_SUPABASE_URL: 'https://abc.supabase.co' })).toBeNull();
    expect(onlineConfig({ RASTER_SUPABASE_ANON_KEY: 'clave' })).toBeNull();
  });

  it('encendido con una dirección de Supabase y su clave pública', () => {
    expect(onlineConfig({ RASTER_SUPABASE_URL: 'https://abc-123.supabase.co/', RASTER_SUPABASE_ANON_KEY: ' clave ' })).toEqual({
      url: 'https://abc-123.supabase.co',
      anonKey: 'clave',
    });
    expect(onlineConfig({ VITE_SUPABASE_URL: 'http://localhost:54321', VITE_SUPABASE_ANON_KEY: 'k' })?.url).toBe('http://localhost:54321');
  });

  it('una dirección que no es de Supabase no enciende nada', () => {
    expect(onlineConfig({ RASTER_SUPABASE_URL: 'http://ejemplo.com', RASTER_SUPABASE_ANON_KEY: 'k' })).toBeNull();
  });
});
