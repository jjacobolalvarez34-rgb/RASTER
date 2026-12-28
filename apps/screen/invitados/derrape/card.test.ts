import { describe, expect, it } from 'vitest';
import { readCard } from './renderer.ts';

describe('DAKART: con qué se dibuja', () => {
  it('reconoce cuando no hay tarjeta de video', () => {
    expect(readCard('ANGLE (Microsoft, Microsoft Basic Render Driver (0x0000008C) Direct3D11 vs_5_0 ps_5_0, D3D11)').soft).toBe(true);
    expect(readCard('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)').soft).toBe(true);
  });
  it('con tarjeta, dice su nombre limpio', () => {
    expect(readCard('ANGLE (Intel, Intel(R) HD Graphics 4600 (0x00000416) Direct3D11 vs_5_0 ps_5_0, D3D11)')).toEqual({ name: 'Intel HD Graphics 4600', soft: false });
    expect(readCard('ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 Laptop GPU (0x000025A2) Direct3D11 vs_5_0 ps_5_0, D3D11)').name).toBe('NVIDIA GeForce RTX 3050 Laptop GPU');
    expect(readCard('Mali-G57')).toEqual({ name: 'Mali-G57', soft: false });
  });
});
