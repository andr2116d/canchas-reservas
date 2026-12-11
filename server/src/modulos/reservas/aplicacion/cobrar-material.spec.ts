import { validarCobroDeMaterial } from './cobrar-material';

const cargoAceptado = (total: string) => ({
  total,
  estadoDelCargo: 'PENDIENTE' as const,
  decisionDelCargo: 'ACEPTADO' as const,
});

describe('validarCobroDeMaterial', () => {
  it('un cargo con céntimos sueltos se cobra en efectivo a 10 céntimos hacia abajo', () => {
    const cobro = validarCobroDeMaterial(cargoAceptado('25.15'), {
      monto: '25.10',
      metodo: 'EFECTIVO',
    });

    expect(cobro.monto.enSoles()).toBe('25.15');
    expect(cobro.redondeo.enSoles()).toBe('0.05');
  });

  it('con Yape se cobra el cargo exacto', () => {
    const cobro = validarCobroDeMaterial(cargoAceptado('25.15'), {
      monto: '25.15',
      metodo: 'YAPE',
      numeroOperacion: '12345678',
      evidenciaId: 1,
    });

    expect(cobro.redondeo.centimos).toBe(0);
  });
});
