import { anunciosQueTocan, type TurnoParaAnunciar } from './anuncios-del-turno';

const INICIO = new Date('2026-12-07T01:00:00.000Z'); // 20:00 en Lima
const FIN = new Date('2026-12-07T02:00:00.000Z'); // 21:00 en Lima
const minutos = (base: Date, cantidad: number) =>
  new Date(base.getTime() + cantidad * 60_000);

function unTurno(cambios: Partial<TurnoParaAnunciar> = {}): TurnoParaAnunciar {
  return {
    codigo: '7K3Q9X',
    estado: 'CONFIRMADA',
    creadoEn: minutos(INICIO, -120),
    inicio: INICIO,
    fin: FIN,
    checkInEn: null,
    finalizadaEn: null,
    confirmadaEn: null,
    ...cambios,
  };
}

describe('anunciosQueTocan', () => {
  it('anuncia una reserva recién creada, aunque falte su pago', () => {
    const ahora = minutos(INICIO, -60);

    expect(
      anunciosQueTocan(
        unTurno({ estado: 'PENDIENTE_DE_PAGO', creadoEn: minutos(ahora, -1) }),
        ahora,
      ),
    ).toEqual(['NUEVA_RESERVA']);
  });

  it('no anuncia una reserva vieja, vencida ni cancelada al aparecer', () => {
    const ahora = minutos(INICIO, -60);

    for (const turno of [
      unTurno({ creadoEn: minutos(ahora, -11) }),
      unTurno({ estado: 'EXPIRADA', creadoEn: minutos(ahora, -1) }),
      unTurno({ estado: 'CANCELADA', creadoEn: minutos(ahora, -1) }),
    ])
      expect(anunciosQueTocan(turno, ahora)).toEqual([]);
  });

  it('anuncia que la reserva quedó confirmada en los minutos siguientes a su pago', () => {
    const ahora = minutos(INICIO, -60);

    expect(
      anunciosQueTocan(unTurno({ confirmadaEn: minutos(ahora, -1) }), ahora),
    ).toEqual(['RESERVA_CONFIRMADA']);
    expect(
      anunciosQueTocan(unTurno({ confirmadaEn: minutos(ahora, -11) }), ahora),
    ).toEqual([]);
    expect(
      anunciosQueTocan(
        unTurno({ estado: 'CANCELADA', confirmadaEn: minutos(ahora, -1) }),
        ahora,
      ),
    ).toEqual([]);
  });

  it('anuncia la llegada en los minutos siguientes al check-in', () => {
    const ahora = minutos(INICIO, -10);

    expect(
      anunciosQueTocan(
        unTurno({ estado: 'EN_JUEGO', checkInEn: minutos(ahora, -2) }),
        ahora,
      ),
    ).toEqual(['LLEGADA']);
  });

  it('anuncia el inicio del turno confirmado o en juego, no el de uno cancelado', () => {
    const ahora = minutos(INICIO, 1);

    expect(anunciosQueTocan(unTurno({ estado: 'EN_JUEGO' }), ahora)).toEqual([
      'INICIO_DEL_TURNO',
    ]);
    expect(anunciosQueTocan(unTurno(), ahora)).toEqual(['INICIO_DEL_TURNO']);
    expect(anunciosQueTocan(unTurno({ estado: 'CANCELADA' }), ahora)).toEqual(
      [],
    );
    expect(anunciosQueTocan(unTurno(), minutos(INICIO, -1))).toEqual([]);
  });

  it('avisa cinco minutos antes del final del turno', () => {
    const turno = unTurno({ estado: 'EN_JUEGO' });

    expect(anunciosQueTocan(turno, minutos(FIN, -5))).toEqual(['FIN_CERCANO']);
    expect(anunciosQueTocan(turno, minutos(FIN, -6))).toEqual([]);
  });

  it('anuncia el fin del turno en juego o el de uno finalizado antes de hora', () => {
    expect(anunciosQueTocan(unTurno({ estado: 'EN_JUEGO' }), FIN)).toEqual([
      'FIN_DEL_TURNO',
    ]);
    const temprano = minutos(FIN, -20);
    expect(
      anunciosQueTocan(
        unTurno({ estado: 'FINALIZADA', finalizadaEn: temprano }),
        minutos(temprano, 1),
      ),
    ).toEqual(['FIN_DEL_TURNO']);
  });

  it('no anuncia el fin de un turno al que nadie llegó', () => {
    expect(anunciosQueTocan(unTurno(), minutos(FIN, 1))).toEqual([]);
  });
});
