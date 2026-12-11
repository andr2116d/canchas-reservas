import { RelojDePrueba } from '../../../../test/compartido/dobles/reloj-de-prueba';
import { AvisosDeReservaDePrueba } from '../../../../test/reservas/dobles/puertos-de-reserva-de-prueba';
import { ConflictoError } from '../../../compartido/dominio/dominio.error';
import { Monto } from '../../../compartido/dominio/monto.value-object';
import {
  type AusenciaMarcada,
  AusenciaDeReservaUseCase,
  type CorreccionDeAusencia,
  type PlanDeAusencia,
  type RegistroDeAusencias,
  type ReservaParaAusencia,
} from './ausencia-de-reserva.use-case';

const A_LAS = (hora: string) => new Date(`2026-11-22T${hora}:00.000-05:00`);
const CODIGO = '7K3Q9X';

function reservaConExcedente(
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
    adelanto: Monto.crear('40'),
    pagado: Monto.crear('80'),
    pagos: [{ intentoId: 11, medio: 'TARJETA', monto: Monto.crear('80') }],
    ausenteDesde: null,
    devolucionIniciada: false,
    ...cambios,
  };
}

class RegistroDeAusenciaConPlan implements RegistroDeAusencias {
  ultimoPlan?: PlanDeAusencia;

  constructor(public reserva: ReservaParaAusencia) {}

  buscar(codigo: string) {
    return Promise.resolve(
      this.reserva.codigo === codigo ? this.reserva : undefined,
    );
  }

  marcar(
    _codigo: string,
    _marcadaPorId: number,
    marcadaEn: Date,
    decidir: (
      reserva: ReservaParaAusencia,
    ) => AusenciaMarcada | { tipo: 'marcar'; plan: PlanDeAusencia },
  ) {
    const decision = decidir(this.reserva);
    if (decision.tipo !== 'marcar') {
      return Promise.resolve({
        ...decision,
        titularId: this.reserva.titularId,
        devuelveEnRecepcion: false,
      });
    }
    this.ultimoPlan = decision.plan;
    this.reserva = { ...this.reserva, estado: 'AUSENTE', ausenteDesde: marcadaEn };
    return Promise.resolve({
      tipo: 'marcada' as const,
      codigo: this.reserva.codigo,
      marcadaEn,
      titularId: this.reserva.titularId,
      devuelveEnRecepcion: decision.plan.devolucionEnDinero.centimos > 0,
    });
  }

  corregir(
    codigo: string,
    { corregidaEn }: CorreccionDeAusencia,
    exigir: (reserva: ReservaParaAusencia) => void,
  ) {
    exigir(this.reserva);
    return Promise.resolve({ tipo: 'corregida' as const, codigo, corregidaEn });
  }
}

function preparar(reserva: ReservaParaAusencia) {
  const registro = new RegistroDeAusenciaConPlan(reserva);
  const avisos = new AvisosDeReservaDePrueba();
  const ausencia = new AusenciaDeReservaUseCase(
    registro,
    avisos,
    new RelojDePrueba(),
  );
  return { ausencia, registro, avisos };
}

describe('AusenciaDeReservaUseCase: devolución del excedente', () => {
  it('al consultar muestra adelanto retenido, monto a devolver y el reparto a sus medios', async () => {
    const { ausencia } = preparar(reservaConExcedente());

    const detalle = await ausencia.consultar(CODIGO, false);

    expect(detalle).toMatchObject({
      adelanto: '40.00',
      pagado: '80.00',
      retenido: '40.00',
      porDevolver: '40.00',
      lineas: [{ medio: 'TARJETA', monto: '40.00', vuelveSolo: true }],
    });
  });

  it('si pagó el total con tarjeta, devuelve el excedente por pasarela y no crea pendiente en recepción', async () => {
    const { ausencia, registro, avisos } = preparar(reservaConExcedente());

    await ausencia.marcar(CODIGO, 3);

    expect(registro.ultimoPlan).toEqual({
      retenido: Monto.crear('40'),
      devolucionEnDinero: Monto.desdeCentimos(0),
      devolucionAlCredito: Monto.desdeCentimos(0),
      porLaPasarela: [{ intentoId: 11, medio: 'TARJETA', monto: Monto.crear('40') }],
    });
    expect(avisos.ausentes).toEqual([{ codigo: CODIGO, titularId: 7 }]);
    expect(avisos.cancelacionesConDevolucion).toEqual([]);
  });

  it('si pagó el excedente en efectivo en el local, queda pendiente en recepción y avisa al personal', async () => {
    const { ausencia, registro, avisos } = preparar(
      reservaConExcedente({
        pagos: [{ intentoId: null, medio: 'EFECTIVO', monto: Monto.crear('80') }],
      }),
    );

    await ausencia.marcar(CODIGO, 3);

    expect(registro.ultimoPlan).toEqual({
      retenido: Monto.crear('40'),
      devolucionEnDinero: Monto.crear('40'),
      devolucionAlCredito: Monto.desdeCentimos(0),
      porLaPasarela: [],
    });
    expect(avisos.cancelacionesConDevolucion).toEqual([CODIGO]);
  });

  it('si el último pago fue con crédito, el excedente vuelve al crédito y nunca en efectivo', async () => {
    const { ausencia, registro, avisos } = preparar(
      reservaConExcedente({
        pagos: [
          { intentoId: 11, medio: 'TARJETA', monto: Monto.crear('40') },
          { intentoId: null, medio: 'CREDITO', monto: Monto.crear('40') },
        ],
      }),
    );

    await ausencia.marcar(CODIGO, 3);

    expect(registro.ultimoPlan).toEqual({
      retenido: Monto.crear('40'),
      devolucionEnDinero: Monto.desdeCentimos(0),
      devolucionAlCredito: Monto.crear('40'),
      porLaPasarela: [],
    });
    expect(avisos.cancelacionesConDevolucion).toEqual([]);
  });

  it('no deja corregir la ausencia si ya se inició una devolución', async () => {
    const { ausencia } = preparar(
      reservaConExcedente({
        estado: 'AUSENTE',
        ausenteDesde: A_LAS('04:50'),
        devolucionIniciada: true,
      }),
    );

    const detalle = await ausencia.consultar(CODIGO, true);
    expect(detalle).toMatchObject({ tipo: 'ausente', corregible: false });
    await expect(
      ausencia.corregir(CODIGO, 1, { motivo: 'El cliente sí llegó a tiempo.' }),
    ).rejects.toThrow(
      new ConflictoError(
        'Ya se inició una devolución por esta ausencia; no se puede corregir.',
        {},
      ),
    );
  });
});
