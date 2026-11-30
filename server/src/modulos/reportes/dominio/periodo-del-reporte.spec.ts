import { periodoDelReporte } from './periodo-del-reporte';

describe('Período del dashboard en Lima', () => {
  it('usa el día de Lima al cruzar la medianoche UTC', () => {
    expect(periodoDelReporte(new Date('2026-12-01T04:59:59Z'), 'hoy')).toEqual({
      hoy: '2026-11-30',
      desde: '2026-11-30',
      hasta: '2026-11-30',
      inicio: new Date('2026-11-30T05:00:00Z'),
      antesDe: new Date('2026-12-01T05:00:00Z'),
    });
  });

  it.each(['2026-12-01T01:00:00Z', '2026-12-07T04:59:59Z'])(
    'ubica lunes a domingo en Lima para %s',
    (ahora) => {
      expect(periodoDelReporte(new Date(ahora), 'semana')).toMatchObject({
        desde: '2026-11-30',
        hasta: '2026-12-06',
        antesDe: new Date('2026-12-07T05:00:00Z'),
      });
    },
  );

  it('incluye todo el mes calendario, incluso en febrero bisiesto', () => {
    expect(
      periodoDelReporte(new Date('2028-02-29T12:00:00Z'), 'mes'),
    ).toMatchObject({
      desde: '2028-02-01',
      hasta: '2028-02-29',
      antesDe: new Date('2028-03-01T05:00:00Z'),
    });
  });

  it('calcula un mes elegido de otro año con el mismo corte en Lima', () => {
    expect(
      periodoDelReporte(new Date('2026-11-29T12:00:00Z'), 'mes', '2024-02'),
    ).toEqual({
      hoy: '2026-11-29',
      desde: '2024-02-01',
      hasta: '2024-02-29',
      inicio: new Date('2024-02-01T05:00:00Z'),
      antesDe: new Date('2024-03-01T05:00:00Z'),
    });
  });

  it('impide consultar diciembre mientras en Lima todavía sea noviembre', () => {
    const ahora = new Date('2026-12-01T04:59:59Z');
    expect(() => periodoDelReporte(ahora, 'mes', '2026-12')).toThrow(
      expect.objectContaining({
        errores: { mes: 'Elige el mes actual o uno anterior.' },
      }),
    );
    expect(periodoDelReporte(ahora, 'mes', '2026-11')).toMatchObject({
      desde: '2026-11-01',
      hasta: '2026-11-30',
    });
  });
});
