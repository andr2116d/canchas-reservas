import { ReservaNoEncontradaError } from '../../../src/compartido/dominio/reserva-no-encontrada.error';
import { Monto } from '../../../src/compartido/dominio/monto.value-object';
import type {
  AperturaGuardada,
  CobroResuelto,
  CuentasDePago,
  ReservaParaPagar,
} from '../../../src/modulos/pagos/aplicacion/cuentas-de-pago.port';
import type { RespuestaDeLaPasarela } from '../../../src/modulos/pagos/aplicacion/pasarela-de-pagos.port';
import type {
  AperturaDelCobro,
  ResultadoDelCobro,
  SituacionDelPago,
} from '../../../src/modulos/pagos/dominio/apertura-del-cobro';
import type { ObjetivoDelPago } from '../../../src/modulos/pagos/dominio/plan-de-pago';

export interface ReservaEnMemoria {
  codigo: string;
  titularId: number;
  estado: string;
  canal: 'WEB' | 'RECEPCION';
  precio: Monto;
  adelanto: Monto;
  venceEn: Date | null;
  credito: Monto;
  versionAceptada: string | null;
  pagos: { concepto: string; monto: Monto; metodo: string }[];
}

interface IntentoEnMemoria {
  id: number;
  codigo: string;
  objetivo: ObjetivoDelPago;
  monto: Monto;
  medio: string;
  estado: 'EN_CURSO' | 'APROBADO' | 'RECHAZADO';
  creadoEn: Date;
  mensaje: string | null;
}

const suma = (montos: Monto[]) =>
  Monto.desdeCentimos(
    montos.reduce((total, { centimos }) => total + centimos, 0),
  );

/** Las cuentas de pago en memoria, con las mismas reglas que guarda la base. */
export class CuentasDePagoEnMemoria implements CuentasDePago {
  readonly intentos: IntentoEnMemoria[] = [];

  constructor(readonly reservas: ReservaEnMemoria[]) {}

  paraPagar(
    titularId: number,
    codigo: string,
  ): Promise<ReservaParaPagar | undefined> {
    const reserva = this.reservas.find(
      (r) => r.codigo === codigo && r.titularId === titularId,
    );
    if (!reserva) return Promise.resolve(undefined);
    return Promise.resolve({
      ...this.situacion(reserva),
      codigo,
      versionDeLaCuenta: reserva.versionAceptada ?? '2026-11-24',
      regla: [{ desdeHoras: 0, porcentaje: 100, ofreceCredito: true }],
    });
  }

  private situacion(reserva: ReservaEnMemoria): SituacionDelPago {
    const aprobados = this.intentos.filter(
      (i) => i.codigo === reserva.codigo && i.estado === 'APROBADO',
    );
    return {
      ...reserva,
      pagado: suma(reserva.pagos.map(({ monto }) => monto)),
      cobrosAprobados: aprobados.length,
      creditoDisponible: reserva.credito,
    };
  }

  abrir(
    pedido: { titularId: number; codigo: string; ahora: Date; version: string },
    decidir: (situacion: SituacionDelPago) => AperturaDelCobro,
  ): Promise<AperturaGuardada> {
    const reserva = this.reservas.find(
      (r) => r.codigo === pedido.codigo && r.titularId === pedido.titularId,
    );
    if (!reserva) throw new ReservaNoEncontradaError();
    const apertura = decidir(this.situacion(reserva));
    reserva.versionAceptada = pedido.version;
    if (apertura.credito.centimos > 0) {
      reserva.pagos.push({
        concepto: 'ADELANTO',
        monto: apertura.credito,
        metodo: 'CREDITO',
      });
      reserva.credito = Monto.desdeCentimos(
        reserva.credito.centimos - apertura.credito.centimos,
      );
    }
    const pagador = {
      correo: 'ana@correo.pe',
      nombres: 'Ana',
      apellidos: 'Ríos',
      celular: '987654321',
    };
    if (apertura.tipo === 'CONFIRMAR_CON_CREDITO') {
      reserva.estado = 'CONFIRMADA';
      return Promise.resolve({
        apertura,
        titularId: reserva.titularId,
        intentoId: null,
        pagador,
      });
    }
    const id = this.agregarIntento(reserva.codigo, apertura, pedido.ahora);
    reserva.estado = 'PENDIENTE_DE_VALIDACION';
    return Promise.resolve({
      apertura,
      titularId: reserva.titularId,
      intentoId: id,
      pagador,
    });
  }

  private agregarIntento(
    codigo: string,
    apertura: Extract<AperturaDelCobro, { tipo: 'COBRAR' }>,
    creadoEn: Date,
  ): number {
    const id = this.intentos.length + 1;
    const { objetivo, monto, medio } = apertura;
    this.intentos.push({
      id,
      codigo,
      objetivo,
      monto,
      medio,
      estado: 'EN_CURSO',
      creadoEn,
      mensaje: null,
    });
    return id;
  }

  resolver(
    intentoId: number,
    respuesta: RespuestaDeLaPasarela & { ahora: Date },
    decidir: (
      situacion: SituacionDelPago,
      cobro: { objetivo: ObjetivoDelPago; monto: Monto },
    ) => ResultadoDelCobro,
  ): Promise<CobroResuelto> {
    const intento = this.intentos.find(({ id }) => id === intentoId)!;
    const reserva = this.reservas.find(
      ({ codigo }) => codigo === intento.codigo,
    )!;
    const base = { codigo: reserva.codigo, titularId: reserva.titularId };
    if (intento.estado !== 'EN_CURSO')
      return Promise.resolve({
        ...base,
        estado: reserva.estado as CobroResuelto['estado'],
        aprobado: intento.estado === 'APROBADO',
        mensaje: intento.mensaje,
      });
    const resultado = decidir(
      { ...this.situacion(reserva), estado: 'PENDIENTE_DE_PAGO' },
      intento,
    );
    intento.estado = respuesta.aprobado ? 'APROBADO' : 'RECHAZADO';
    intento.mensaje = respuesta.aprobado ? null : respuesta.mensaje;
    resultado.pagos.forEach((pago) =>
      reserva.pagos.push({ ...pago, metodo: intento.medio }),
    );
    reserva.estado = resultado.estado;
    return Promise.resolve({
      ...base,
      estado: resultado.estado,
      aprobado: respuesta.aprobado,
      mensaje: intento.mensaje,
    });
  }

  cobrosSinRespuesta(antesDe: Date): Promise<number[]> {
    return Promise.resolve(
      this.intentos
        .filter(
          ({ estado, creadoEn }) => estado === 'EN_CURSO' && creadoEn < antesDe,
        )
        .map(({ id }) => id),
    );
  }
}

/** Una reserva web pendiente de pago de S/ 60 con S/ 30 de adelanto, que vence en 10 minutos. */
export const unaReservaPorPagar = (
  cambios: Partial<ReservaEnMemoria> = {},
): ReservaEnMemoria => ({
  codigo: '7K3Q9X',
  titularId: 7,
  estado: 'PENDIENTE_DE_PAGO',
  canal: 'WEB',
  precio: Monto.crear('60'),
  adelanto: Monto.crear('30'),
  venceEn: new Date('2026-12-10T15:10:00Z'),
  credito: Monto.desdeCentimos(0),
  versionAceptada: null,
  pagos: [],
  ...cambios,
});
