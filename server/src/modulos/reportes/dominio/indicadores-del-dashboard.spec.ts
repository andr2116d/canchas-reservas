import {
  calcularDashboard,
  INDICADORES,
  type FuentesDelDashboard,
  type Indicador,
} from './indicadores-del-dashboard';

const turno = (
  estado: FuentesDelDashboard['turnos'][number]['estado'],
  codigo: string = estado,
) => ({
  codigo,
  estado,
  cancha: 'Cancha Uno',
  inicio: new Date('2026-11-29T14:00:00Z'),
  fin: new Date('2026-11-29T15:30:00Z'),
  precio: 9000,
  pagado: 0,
});

const confirmada = { ...turno('CONFIRMADA'), pagado: 9000 };
const ausente = turno('AUSENTE');
const fueraDelRango = turno('CONFIRMADA', 'OTRO-DIA');
const cancelada = {
  ...turno('CANCELADA'),
  motivo: 'A_PEDIDO_DEL_CLIENTE',
} as const;

const fuentes: FuentesDelDashboard = {
  turnos: [
    turno('PENDIENTE_DE_PAGO'),
    turno('PENDIENTE_DE_VALIDACION'),
    confirmada,
    { ...turno('EN_JUEGO'), pagado: 3000 },
    turno('FINALIZADA'),
    ausente,
    turno('EXPIRADA'),
    cancelada,
    { ...turno('CANCELADA', 'FALLA'), motivo: 'FALLA_DEL_LOCAL' },
  ],
  pagos: [
    { reserva: confirmada, concepto: 'ADELANTO', centimos: 5000 },
    // En efectivo se recibieron 39.95: 5 céntimos de redondeo a favor del cliente.
    { reserva: confirmada, concepto: 'SALDO', centimos: 4000, redondeo: 5 },
    { reserva: ausente, concepto: 'ADELANTO', centimos: 5000 },
    { reserva: fueraDelRango, concepto: 'ADELANTO', centimos: 20000 },
    { reserva: confirmada, concepto: 'MATERIAL', centimos: 1550 },
  ],
  // En efectivo se entregaron 20.05: 5 céntimos de redondeo a favor del cliente.
  devoluciones: [{ reserva: cancelada, centimos: 2000, redondeo: 5 }],
};

const esperados: Record<Indicador, number> = {
  'turnos-programados': 6,
  'horas-vendidas': 360,
  'cancelados-cliente': 1,
  'cancelados-local': 1,
  'turnos-expirados': 1,
  'ingreso-proyectado': 27000,
  'ingreso-cobrado': 31990,
  'saldo-por-cobrar': 15000,
  'cargos-material': 1550,
  'redondeo-a-favor': 10,
};

describe('Indicadores del dashboard', () => {
  it.each(INDICADORES)(
    'calcula %s y concilia el detalle con el total',
    (indicador) => {
      const { totales, detalle } = calcularDashboard(fuentes, indicador);
      expect(totales[indicador]).toBe(esperados[indicador]);
      expect(
        detalle?.reservas.reduce((suma, { aporte }) => suma + aporte, 0),
      ).toBe(esperados[indicador]);
    },
  );

  it('conserva el adelanto del ausente y agrupa los movimientos de una misma reserva', () => {
    const { detalle } = calcularDashboard(fuentes, 'ingreso-cobrado');
    expect(detalle?.reservas).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ codigo: 'CONFIRMADA', aporte: 8995 }),
        expect.objectContaining({ codigo: 'AUSENTE', aporte: 5000 }),
        expect.objectContaining({ codigo: 'OTRO-DIA', aporte: 20000 }),
        expect.objectContaining({ codigo: 'CANCELADA', aporte: -2005 }),
      ]),
    );
    expect(detalle?.reservas).toHaveLength(4);
  });

  it('devuelve ceros y detalle vacío para un período sin actividad', () => {
    const { totales, detalle } = calcularDashboard(
      { turnos: [], pagos: [], devoluciones: [] },
      'turnos-expirados',
    );
    expect(Object.values(totales).every((numero) => numero === 0)).toBe(true);
    expect(detalle?.reservas).toEqual([]);
  });

  it('solo muestra turnos del rango que tienen un saldo pendiente', () => {
    const { detalle } = calcularDashboard(fuentes, 'saldo-por-cobrar');
    expect(detalle?.reservas).toMatchObject([
      { codigo: 'EN_JUEGO', aporte: 6000 },
      { codigo: 'FINALIZADA', aporte: 9000 },
    ]);
  });
});
