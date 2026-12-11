import { Monto } from '../../../compartido/dominio/monto.value-object';
import { comprobarComprobante } from './comprobante-elegido';

describe('Comprobante de un cobro invitado', () => {
  it('emite boleta sin documento al omitir la elección hasta S/ 700.00', () => {
    expect(comprobarComprobante({}, Monto.crear('700'), true)).toEqual({ boletaSinDocumento: true });
    expect(() => comprobarComprobante({}, Monto.crear('700.01'), true)).toThrow();
  });

  it('exige documento válido cuando se pide boleta identificada y no se cambia el de una cuenta', () => {
    expect(() => comprobarComprobante({ boletaSinDocumento: false }, Monto.crear('30'), true)).toThrow();
    const documentoDeBoleta = { tipo: 'DNI', numero: '99999990' };
    expect(comprobarComprobante({ documentoDeBoleta }, Monto.crear('701'), true)).toMatchObject({ documentoDeBoleta });
    expect(() => comprobarComprobante({ documentoDeBoleta }, Monto.crear('30'), false)).toThrow();
  });
});
