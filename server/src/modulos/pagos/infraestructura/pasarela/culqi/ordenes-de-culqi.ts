import { randomBytes } from 'node:crypto';
import type {
  EstadoDeLaOrden,
  OrdenCreada,
  OrdenParaLaPasarela,
} from '../../../aplicacion/pasarela-de-pagos.port';
import type { ClienteDeCulqi } from './cliente-de-culqi';
import { esQrDeCulqi } from './imagen-del-qr';

export const CODIGO_DE_ORDEN = /^ord_(test|live)_[A-Za-z0-9]+$/;

// Los estados de una orden en la especificación de la API de Culqi (apidocs.culqi.com).
const ESTADOS = new Map<unknown, EstadoDeLaOrden>([
  ['created', 'PENDIENTE'],
  ['pending', 'PENDIENTE'],
  ['paid', 'PAGADA'],
  ['expired', 'VENCIDA'],
  ['deleted', 'VENCIDA'],
]);

/**
 * La orden confirmada (con QR), en céntimos y con vencimiento en segundos UNIX, como la
 * documenta Culqi. Su número y su metadata llevan el intento para cuadrarla después.
 */
function cuerpoDeLaOrden(orden: OrdenParaLaPasarela) {
  const { intentoId, codigoDeReserva, pagador } = orden;
  return {
    amount: orden.monto.centimos,
    currency_code: 'PEN',
    description: `Reserva ${codigoDeReserva} en La Previa`,
    // Culqi lo exige único (1 a 36 caracteres) en toda la cuenta: los ids de una base que se
    // reinicia (pruebas) se repetirían, así que lleva además un sufijo aleatorio.
    order_number: `${codigoDeReserva}-${intentoId}-${randomBytes(4).toString('hex')}`,
    expiration_date: Math.floor(orden.venceEn.getTime() / 1000),
    client_details: {
      first_name: pagador.nombres,
      last_name: pagador.apellidos,
      email: pagador.correo,
      phone_number: pagador.celular,
    },
    confirm: true,
    metadata: { intento_id: String(intentoId), reserva: codigoDeReserva },
  };
}

/** Crea la orden; solo acepta un QR servido desde la dirección de Culqi. */
export async function crearOrdenEnCulqi(
  cliente: ClienteDeCulqi,
  orden: OrdenParaLaPasarela,
): Promise<OrdenCreada> {
  const { estado, cuerpo } = await cliente.enviar(
    '/orders',
    cuerpoDeLaOrden(orden),
  );
  if (estado !== 201 || typeof cuerpo.id !== 'string') {
    const motivo =
      typeof cuerpo.merchant_message === 'string'
        ? cuerpo.merchant_message
        : `respondió ${estado}`;
    throw new Error(`Culqi no creó la orden: ${motivo}`);
  }
  if (!CODIGO_DE_ORDEN.test(cuerpo.id) || !esQrDeCulqi(cuerpo.qr))
    throw new Error('Culqi no dio el QR de la orden.');
  return { codigoDeOrden: cuerpo.id, qr: cuerpo.qr };
}

/** En qué está la orden; un estado que no se conoce no se da por resuelto. */
export async function consultarOrdenEnCulqi(
  cliente: ClienteDeCulqi,
  codigoDeOrden: string,
): Promise<EstadoDeLaOrden> {
  if (!CODIGO_DE_ORDEN.test(codigoDeOrden))
    throw new Error('El código no es de una orden de Culqi.');
  const { estado, cuerpo } = await cliente.leer(`/orders/${codigoDeOrden}`);
  const conocido = ESTADOS.get(cuerpo.state);
  if (estado !== 200 || cuerpo.id !== codigoDeOrden || !conocido)
    throw new Error(`Culqi no dio el estado de la orden ${codigoDeOrden}.`);
  return conocido;
}
