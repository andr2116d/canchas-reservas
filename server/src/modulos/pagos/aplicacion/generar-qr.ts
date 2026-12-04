import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import { type ResultadoDelPago, guardarRespuesta } from './cobrar-intento';
import type { CuentasDePago } from './cuentas-de-pago.port';
import type { OrdenesConQr } from './ordenes-con-qr.port';
import type {
  OrdenParaLaPasarela,
  PasarelaDePagos,
} from './pasarela-de-pagos.port';

export const SIN_QR =
  'No se pudo generar el QR. No se cobró nada: vuelve a intentarlo o paga con tarjeta o Yape.';

export interface DependenciasDelQr {
  cuentas: CuentasDePago;
  ordenes: OrdenesConQr;
  pasarela: Pick<PasarelaDePagos, 'crearOrden'>;
  reloj: Reloj;
}

/**
 * Crea en la pasarela la orden con QR del cobro en curso y la guarda: queda esperando que quien
 * paga la escanee. Si la pasarela no la crea, el cobro se rechaza sin cobrar nada.
 */
export async function generarQr(
  d: DependenciasDelQr,
  orden: OrdenParaLaPasarela,
): Promise<ResultadoDelPago> {
  try {
    const creada = await d.pasarela.crearOrden(orden);
    await d.ordenes.guardar(orden.intentoId, creada);
    return {
      codigo: orden.codigoDeReserva,
      estado: 'PENDIENTE_DE_PAGO',
      aprobado: false,
      mensaje: null,
      pideAutenticacion: false,
      esperaQr: true,
    };
  } catch {
    const { titularId: _titular, ...resuelto } = await guardarRespuesta(
      d.cuentas,
      orden.intentoId,
      { aprobado: false, mensaje: SIN_QR, ahora: d.reloj.ahora() },
    );
    return { ...resuelto, pideAutenticacion: false, esperaQr: false };
  }
}
