import { RelojDePrueba } from '../../../../test/compartido/dobles/reloj-de-prueba';
import { AvisosDeReservaDePrueba } from '../../../../test/reservas/dobles/puertos-de-reserva-de-prueba';
import {
  ConflictoError,
  NoEncontradoError,
  ReglaInvalidaError,
} from '../../../compartido/dominio/dominio.error';
import { Monto } from '../../../compartido/dominio/monto.value-object';
import {
  type AusenciaMarcada,
  AusenciaDeReservaUseCase,
  type CorreccionDeAusencia,
  type PlanDeAusencia,
  type RegistroDeAusencias,
  type ReservaParaAusencia,
} from './ausencia-de-reserva.use-case';

// El reloj de prueba marca el 22 de noviembre de 2026 a las 05:00 de Lima.
const A_LAS = (hora: string) => new Date(`2026-11-22T${hora}:00.000-05:00`);
const CODIGO = '7K3Q9X';

/** Una reserva confirmada de 04:30 a 05:30: su tolerancia de 15 minutos terminó a las 04:45. */
function unaReserva(
  cambios: Partial<ReservaParaAusencia> = {},
): ReservaParaAusencia {
  return {
    codigo: CODIGO,
    titularId: 7,
    estado: 'CONFIRMADA',
    inicio: A_LAS('04:30'),
    fin: A_LAS('05:30'),
    venceEn: null,
    ventana: null,
    cancha: 'Cancha 1',
    cliente: 'Lucía Ramos Vega',
    adelanto: Monto.crear('80'),
    pagado: Monto.crear('80'),
    pagos: [{ intentoId: null, medio: 'EFECTIVO', monto: Monto.crear('80') }],
    ausenteDesde: null,
    devolucionIniciada: false,
    ...cambios,
  };
}

/** Guarda una sola reserva en memoria, como la base: marca y corrige si la regla lo permite. */
class RegistroEnMemoria implements RegistroDeAusencias {
  readonly correcciones: { motivo: string; corregidaPorId: number }[] = [];
  constructor(public reserva: ReservaParaAusencia | undefined) {}
  buscar(codigo: string) {
    return Promise.resolve(this.reserva?.codigo === codigo ? this.reserva : undefined);
  }
  marcar(
    _codigo: string,
    _marcadaPorId: number,
    marcadaEn: Date,
    decidir: (r: ReservaParaAusencia) => AusenciaMarcada | { tipo: 'marcar'; plan: PlanDeAusencia },
  ) {
    const reserva = this.reserva!;
    const decision = decidir(reserva);
    if (decision.tipo !== 'marcar')
      return Promise.resolve({ ...decision, titularId: 7, devuelveEnRecepcion: false });
    this.reserva = { ...reserva, estado: 'AUSENTE', ausenteDesde: marcadaEn };
    return Promise.resolve({
      tipo: 'marcada' as const,
      codigo: reserva.codigo,
      marcadaEn,
      titularId: reserva.titularId,
      devuelveEnRecepcion: decision.plan.devolucionEnDinero.centimos > 0,
    });
  }
  corregir(
    codigo: string,
    { corregidaPorId, corregidaEn, motivo }: CorreccionDeAusencia,
    exigir: (reserva: ReservaParaAusencia) => void,
  ) {
    exigir(this.reserva!);
    this.correcciones.push({ motivo, corregidaPorId });
    this.reserva = { ...this.reserva!, estado: 'CONFIRMADA', ausenteDesde: null };
    return Promise.resolve({ tipo: 'corregida' as const, codigo, corregidaEn });
  }
}

function crear(reserva: ReservaParaAusencia | undefined = unaReserva()) {
  const registro = new RegistroEnMemoria(reserva);
  const avisos = new AvisosDeReservaDePrueba();
  const reloj = new RelojDePrueba();
  const ausencia = new AusenciaDeReservaUseCase(registro, avisos, reloj);
  return { ausencia, registro, avisos, reloj };
}

describe('AusenciaDeReservaUseCase', () => {
  it('muestra el turno por marcar con lo pagado, que no se devuelve', async () => {
    const { ausencia } = crear();

    await expect(ausencia.consultar(CODIGO, false)).resolves.toEqual({
      tipo: 'por-marcar',
      codigo: CODIGO,
      cancha: 'Cancha 1',
      cliente: 'Lucía Ramos Vega',
      fecha: '2026-11-22',
      desde: '04:30',
      hasta: '05:30',
      adelanto: '80.00',
      pagado: '80.00',
      retenido: '80.00',
      porDevolver: '0.00',
      lineas: null,
    });
  });

  it('marca la ausencia, retiene lo pagado sin cobrar nada y avisa al titular', async () => {
    const { ausencia, registro, avisos, reloj } = crear();

    const resultado = await ausencia.marcar(CODIGO, 3);

    expect(resultado).toEqual({
      tipo: 'marcada',
      codigo: CODIGO,
      marcadaEn: reloj.ahora(),
    });
    expect(registro.reserva).toMatchObject({
      estado: 'AUSENTE',
      pagado: Monto.crear('80'),
    });
    expect(avisos.ausentes).toEqual([{ codigo: CODIGO, titularId: 7 }]);
  });

  it('antes de que termine la tolerancia lo rechaza diciendo desde qué hora se puede', async () => {
    const { ausencia } = crear(
      unaReserva({ inicio: A_LAS('04:50'), fin: A_LAS('05:50') }),
    );

    await expect(ausencia.marcar(CODIGO, 3)).rejects.toThrow(
      'Se puede marcar como ausente desde las 05:05',
    );
    await expect(ausencia.consultar(CODIGO, false)).rejects.toBeInstanceOf(
      ConflictoError,
    );
  });

  it('usa la tolerancia que guardó la reserva', async () => {
    const { ausencia } = crear(
      unaReserva({ ventana: { minutosAntes: 30, minutosDespues: 45 } }),
    );

    await expect(ausencia.marcar(CODIGO, 3)).rejects.toThrow('desde las 05:15');
  });

  it('con varios turnos cuenta la tolerancia desde el inicio del último turno', async () => {
    // Reloj en 05:00; reserva de 03:30 a 06:30 cuyo último turno empieza a las 05:30 (tolerancia hasta 05:45).
    const { ausencia } = crear(
      unaReserva({
        inicio: A_LAS('03:30'),
        fin: A_LAS('06:30'),
        inicioDelUltimoTurno: A_LAS('05:30'),
      }),
    );

    await expect(ausencia.marcar(CODIGO, 3)).rejects.toThrow(
      'Se puede marcar como ausente desde las 05:45',
    );
  });

  it.each([
    'PENDIENTE_DE_VALIDACION',
    'EN_JUEGO',
    'CANCELADA',
    'EXPIRADA',
    'FINALIZADA',
  ] as const)('rechaza una reserva %s con su motivo', async (estado) => {
    const { ausencia, avisos } = crear(unaReserva({ estado }));

    await expect(ausencia.marcar(CODIGO, 3)).rejects.toThrow(
      'Solo se puede marcar como ausente una reserva confirmada.',
    );
    expect(avisos.ausentes).toEqual([]);
  });

  it('una pendiente de pago vencida se rechaza como expirada', async () => {
    const { ausencia } = crear(
      unaReserva({ estado: 'PENDIENTE_DE_PAGO', venceEn: A_LAS('04:40') }),
    );

    await expect(ausencia.marcar(CODIGO, 3)).rejects.toThrow(
      'La reserva está expirada.',
    );
  });

  it('una segunda marca ve la primera sin avisar dos veces', async () => {
    const { ausencia, avisos } = crear();
    const primera = await ausencia.marcar(CODIGO, 3);

    const segunda = await ausencia.marcar(CODIGO, 4);

    expect(segunda).toEqual({ ...primera, tipo: 'ya-marcada' });
    expect(avisos.ausentes).toHaveLength(1);
  });

  it('una reserva ausente se muestra marcada y solo administración la puede corregir', async () => {
    const marcadaEn = A_LAS('04:50');
    const { ausencia } = crear(
      unaReserva({ estado: 'AUSENTE', ausenteDesde: marcadaEn }),
    );

    await expect(ausencia.consultar(CODIGO, false)).resolves.toMatchObject({
      tipo: 'ausente',
      marcadaEn,
      corregible: false,
    });
    await expect(ausencia.consultar(CODIGO, true)).resolves.toMatchObject({
      corregible: true,
    });
  });

  it('corrige con el motivo sin espacios de más y la reserva vuelve a confirmada', async () => {
    const { ausencia, registro } = crear(
      unaReserva({ estado: 'AUSENTE', ausenteDesde: A_LAS('04:50') }),
    );

    await ausencia.corregir(CODIGO, 1, {
      motivo: '  El cliente llegó y esperaba en la puerta.  ',
    });

    expect(registro.reserva?.estado).toBe('CONFIRMADA');
    expect(registro.correcciones).toEqual([
      {
        motivo: 'El cliente llegó y esperaba en la puerta.',
        corregidaPorId: 1,
      },
    ]);
  });

  it.each([undefined, '', 'Muy corto', 'x'.repeat(301)])(
    'pide un motivo de 10 a 300 caracteres (%j)',
    async (motivo) => {
      const { ausencia, registro } = crear(
        unaReserva({ estado: 'AUSENTE', ausenteDesde: A_LAS('04:50') }),
      );

      const error = await ausencia
        .corregir(CODIGO, 1, { motivo })
        .catch((e: unknown) => e);

      expect(error).toBeInstanceOf(ReglaInvalidaError);
      expect((error as ReglaInvalidaError).errores).toEqual({
        motivo: 'Escribe un motivo de 10 a 300 caracteres.',
      });
      expect(registro.correcciones).toEqual([]);
    },
  );

  it('acepta un motivo de exactamente 10 y de 300 caracteres', async () => {
    for (const motivo of ['x'.repeat(10), 'x'.repeat(300)]) {
      const { ausencia } = crear(
        unaReserva({ estado: 'AUSENTE', ausenteDesde: A_LAS('04:50') }),
      );
      await expect(
        ausencia.corregir(CODIGO, 1, { motivo }),
      ).resolves.toMatchObject({ tipo: 'corregida' });
    }
  });

  it('no corrige una reserva que no está ausente', async () => {
    const { ausencia } = crear();

    await expect(
      ausencia.corregir(CODIGO, 1, { motivo: 'Se marcó por error.' }),
    ).rejects.toThrow('Solo se corrige una reserva marcada como ausente.');
  });

  it('después de corregida se puede volver a marcar', async () => {
    const { ausencia, avisos } = crear();
    await ausencia.marcar(CODIGO, 3);
    await ausencia.corregir(CODIGO, 1, {
      motivo: 'Estaba en el estacionamiento.',
    });

    await expect(ausencia.marcar(CODIGO, 3)).resolves.toMatchObject({
      tipo: 'marcada',
    });
    expect(avisos.ausentes).toHaveLength(2);
  });

  it('un código inválido o desconocido responde como si no existiera', async () => {
    const { ausencia } = crear();

    for (const codigo of ['codigo-invalido', 'ZZZZZZ']) {
      await expect(ausencia.consultar(codigo, true)).rejects.toBeInstanceOf(
        NoEncontradoError,
      );
    }
    await expect(ausencia.marcar('x', 3)).rejects.toBeInstanceOf(
      NoEncontradoError,
    );
    await expect(
      ausencia.corregir('x', 1, { motivo: 'Se marcó por error.' }),
    ).rejects.toBeInstanceOf(NoEncontradoError);
  });
});
