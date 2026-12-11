import { Contrasena } from './contrasena.value-object';
import { generarContrasenaTemporal } from './generar-contrasena-temporal';

describe('generarContrasenaTemporal', () => {
  it('siempre genera una contraseña válida según las reglas del dominio', () => {
    for (let i = 0; i < 30; i++) {
      const generada = generarContrasenaTemporal();
      expect(generada.length).toBeGreaterThanOrEqual(12);
      expect(() => Contrasena.crear(generada)).not.toThrow();
    }
  });

  it('evita caracteres fáciles de confundir y varía en cada llamada', () => {
    const primera = generarContrasenaTemporal();
    const segunda = generarContrasenaTemporal();

    expect(primera).not.toMatch(/[0O1lI]/);
    expect(segunda).not.toMatch(/[0O1lI]/);
    expect(primera).not.toBe(segunda);
  });
});
