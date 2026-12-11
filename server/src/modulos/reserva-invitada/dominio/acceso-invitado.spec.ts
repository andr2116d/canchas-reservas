import {
  estadoDelCodigo,
  minutosDeUnCodigo,
} from './acceso-invitado';
import { validarDatosDeInvitado } from './datos-de-invitado';

const AHORA = new Date('2026-12-10T20:00:00Z');
const codigo = { venceEn: minutosDeUnCodigo(AHORA), intentos: 0, accesoHash: null };

describe('Acceso para reservar sin cuenta', () => {
  it('permite confirmar una sola vez y vence en el instante del límite', () => {
    expect(estadoDelCodigo(codigo, AHORA)).toBe('VIGENTE');
    expect(estadoDelCodigo(codigo, codigo.venceEn)).toBe('INUTILIZABLE');
    expect(estadoDelCodigo({ ...codigo, accesoHash: 'guardado' }, AHORA)).toBe('INUTILIZABLE');
  });

  it('el sexto intento fallido bloquea los siguientes pedidos', () => {
    expect(estadoDelCodigo({ ...codigo, intentos: 5 }, AHORA)).toBe('VIGENTE');
    expect(estadoDelCodigo({ ...codigo, intentos: 6 }, AHORA)).toBe('INUTILIZABLE');
  });

  it('admite a una persona que ya cumplió 18 e informa el dato inválido de una menor', () => {
    const datos = { nombres: 'Rocío', apellidos: 'León', celular: '987654321' };
    expect(validarDatosDeInvitado({ ...datos, fechaNacimiento: '2008-12-10' }, AHORA).fechaNacimiento.fecha).toBe('2008-12-10');
    expect(() => validarDatosDeInvitado({ ...datos, fechaNacimiento: '2008-12-11' }, AHORA)).toThrow();
  });
});
