import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import { ConflictoError } from '../../../compartido/dominio/dominio.error';
import { decidirResultado } from '../dominio/apertura-del-cobro';
import type { CobroResuelto, CuentasDePago } from './cuentas-de-pago.port';
import type {
  CobroParaLaPasarela,
  PasarelaDePagos,
  RespuestaDeLaPasarela,
} from './pasarela-de-pagos.port';

export interface ResultadoDelPago {
  codigo: string;
  estado: CobroResuelto['estado'];
  aprobado: boolean;
  mensaje: string | null;
  /** El banco pide que quien paga verifique su tarjeta antes de cobrar. */
  pideAutenticacion: boolean;
  /** Con QR: la orden está creada y espera que quien paga la escanee. */
  esperaQr?: boolean;
}

export interface DependenciasDelCobro {
  cuentas: CuentasDePago;
  pasarela: Pick<PasarelaDePagos, 'cobrar'>;
  reloj: Reloj;
}

const SIN_RESPUESTA =
  'No pudimos confirmar el pago. Revisa tu reserva en unos minutos: no se cobra dos veces.';
export const SIN_AUTENTICACION =
  'El banco no pudo verificar la tarjeta. No se cobró nada: prueba con otra tarjeta o con Yape.';

/** Guarda la respuesta de un cobro en curso con el resultado que le corresponde. */
export async function guardarRespuesta(
  cuentas: CuentasDePago,
  intentoId: number,
  respuesta: RespuestaDeLaPasarela & { ahora: Date },
): Promise<CobroResuelto> {
  return cuentas.resolver(intentoId, respuesta, (situacion, cobro) =>
    decidirResultado(situacion, cobro, {
      aprobado: respuesta.aprobado,
      ahora: respuesta.ahora,
    }),
  );
}

/**
 * Pide a la pasarela el cobro de un intento en curso y guarda su respuesta. Si el banco pide
 * verificar una tarjeta, el cobro queda esperando; si ya se verificó (o no es tarjeta), se rechaza.
 */
export async function cobrarIntento(
  d: DependenciasDelCobro,
  cobro: CobroParaLaPasarela,
): Promise<ResultadoDelPago> {
  const respuesta = await d.pasarela.cobrar(cobro).catch(() => {
    throw new ConflictoError(SIN_RESPUESTA, {});
  });
  const ahora = d.reloj.ahora();
  const puedeEsperar = cobro.medio === 'TARJETA' && !cobro.autenticacion;
  if ('pideAutenticacion' in respuesta && puedeEsperar) {
    await d.cuentas.esperarAutenticacion(cobro.intentoId, ahora);
    return {
      codigo: cobro.codigoDeReserva,
      estado: 'PENDIENTE_DE_PAGO',
      aprobado: false,
      mensaje: null,
      pideAutenticacion: true,
    };
  }
  const final =
    'pideAutenticacion' in respuesta
      ? { aprobado: false as const, mensaje: SIN_AUTENTICACION }
      : respuesta;
  const { titularId: _titular, ...resuelto } = await guardarRespuesta(
    d.cuentas,
    cobro.intentoId,
    { ...final, ahora },
  );
  return { ...resuelto, pideAutenticacion: false };
}
