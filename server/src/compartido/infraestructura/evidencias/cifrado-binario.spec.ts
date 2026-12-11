import { randomBytes } from 'node:crypto';
import { cifrarBinario, descifrarBinario } from './cifrado-binario';

describe('cifrado-binario (AES-256-GCM con contexto)', () => {
  const clave = randomBytes(32);

  it('cifra y descifra bytes conservando el contenido exacto', () => {
    const original = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5]);
    const contexto = 'evidencia_de_pago.contenido:evidencias/2026/12/a.enc';

    const cifrado = cifrarBinario(original, clave, contexto);

    expect(cifrado.subarray(0, 4).toString('ascii')).toBe('LPE2');
    expect(cifrado.includes(original)).toBe(false);
    expect(descifrarBinario(cifrado, clave, contexto)).toEqual(original);
  });

  it('genera resultados distintos para los mismos bytes por el IV aleatorio', () => {
    const original = Buffer.from('captura-yape');

    const a = cifrarBinario(original, clave, 'ctx');
    const b = cifrarBinario(original, clave, 'ctx');

    expect(a.equals(b)).toBe(false);
  });

  it('rechaza descifrar con otro contexto (objeto movido de clave) o datos alterados', () => {
    const cifrado = cifrarBinario(Buffer.from('captura'), clave, 'ctx-1');

    expect(() => descifrarBinario(cifrado, clave, 'ctx-2')).toThrow();
    const alterado = Buffer.from(cifrado);
    alterado[alterado.length - 1] ^= 0xff;
    expect(() => descifrarBinario(alterado, clave, 'ctx-1')).toThrow();
  });

  it('rechaza otra clave o formato irreconocible', () => {
    const cifrado = cifrarBinario(Buffer.from('captura'), clave, 'ctx');

    expect(() => descifrarBinario(cifrado, randomBytes(32), 'ctx')).toThrow();
    expect(() => descifrarBinario(Buffer.from('plano'), clave, 'ctx')).toThrow();
  });
});
