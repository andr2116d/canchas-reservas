import type { Monto } from '../../../../../compartido/dominio/monto.value-object';
import type {
  CredencialesDelNavegador,
  CobroParaLaPasarela,
  CobroPorConsultar,
  EstadoDeLaOrden,
  ImagenDelQr,
  OrdenCreada,
  OrdenParaLaPasarela,
  PasarelaDePagos,
  RespuestaDeLaPasarela,
  RespuestaDelCobro,
} from '../../../aplicacion/pasarela-de-pagos.port';
import type { ClienteDeCulqi, RespuestaDeCulqi } from './cliente-de-culqi';
import { traerImagenDelQr } from './imagen-del-qr';
import { consultarOrdenEnCulqi, crearOrdenEnCulqi } from './ordenes-de-culqi';
import {
  CODIGO_DE_CARGO,
  esCargoAprobado,
  esDelIntento,
  esDevolucion,
  leerLista,
} from './lectura-de-culqi';

const SIN_PROCESAR =
  'No se pudo procesar el pago y no se cobró nada. Vuelve a ingresar los datos.';
const NO_COMPLETADO = 'El pago no se completó. No se cobró nada.';
// Pasado este rato desde que empezó el cobro, el token ya venció y Culqi no puede cobrarlo.
const MINUTOS_PARA_DARLO_POR_PERDIDO = 10;
// Los tipos de error de Culqi cuyo mensaje es para quien paga.
const RECHAZOS_DEL_BANCO = [
  'card_error',
  'operacion_denegada',
  'venta_denegada',
];

/**
 * Cobra, consulta y devuelve con la API de Culqi, y crea y consulta las órdenes con QR. El cargo
 * y la orden llevan el intento en su metadata.
 */
export class CulqiPasarelaDePagosAdapter implements PasarelaDePagos {
  readonly modo = 'CULQI' as const;
  // Culqi rechaza correos de más de 50 caracteres en sus tokens y cargos (probado en su sandbox).
  readonly largoMaximoDelCorreo = 50;

  constructor(
    private readonly cliente: ClienteDeCulqi,
    readonly credenciales: CredencialesDelNavegador | null = null,
  ) {}

  async cobrar(cobro: CobroParaLaPasarela): Promise<RespuestaDelCobro> {
    const respuesta = await this.cliente.enviar(
      '/charges',
      cuerpoDelCargo(cobro),
    );
    return leerRespuestaDelCargo(respuesta, cobro);
  }

  crearOrden(orden: OrdenParaLaPasarela): Promise<OrdenCreada> {
    return crearOrdenEnCulqi(this.cliente, orden);
  }

  consultarOrden(codigoDeOrden: string): Promise<EstadoDeLaOrden> {
    return consultarOrdenEnCulqi(this.cliente, codigoDeOrden);
  }

  imagenDelQr(qr: string): Promise<ImagenDelQr> {
    return traerImagenDelQr(qr);
  }

  async consultar(cobro: CobroPorConsultar): Promise<RespuestaDeLaPasarela> {
    const desde = cobro.desde.getTime() - 60_000;
    const cargos = await leerLista(
      this.cliente,
      `/charges?creation_date_from=${desde}&creation_date_to=${cobro.ahora.getTime()}&limit=100`,
    );
    const intento = { ...cobro, centimos: cobro.monto.centimos };
    const suyo = cargos
      .filter(esCargoAprobado)
      .find((cargo) => esDelIntento(cargo, intento));
    if (suyo) return { aprobado: true, codigoDeCargo: suyo.id };
    const minutos = (cobro.ahora.getTime() - cobro.desde.getTime()) / 60_000;
    if (minutos < MINUTOS_PARA_DARLO_POR_PERDIDO)
      throw new Error('Todavía no se sabe si el cobro se hizo.');
    return { aprobado: false, mensaje: NO_COMPLETADO };
  }

  async devolver({
    codigoDeCargo,
    monto,
  }: {
    codigoDeCargo: string;
    monto: Monto;
  }): Promise<{ codigoDeDevolucion: string }> {
    if (!CODIGO_DE_CARGO.test(codigoDeCargo))
      throw new Error('El código de cargo no es de Culqi.');
    const { estado, cuerpo } = await this.cliente.enviar('/refunds', {
      amount: monto.centimos,
      charge_id: codigoDeCargo,
      reason: 'solicitud_comprador',
    });
    if (estado === 201 && esDevolucion(cuerpo))
      return { codigoDeDevolucion: cuerpo.id };
    const hecha = await this.devolucionYaHecha(codigoDeCargo, monto);
    if (hecha) return { codigoDeDevolucion: hecha };
    throw new Error(mensajeDelError(cuerpo, 'Culqi no hizo la devolución.'));
  }

  /** Si el cargo ya se devolvió entero por ese monto, la respuesta anterior se perdió. */
  private async devolucionYaHecha(
    codigoDeCargo: string,
    monto: Monto,
  ): Promise<string | undefined> {
    const { estado, cuerpo } = await this.cliente.leer(
      `/charges/${codigoDeCargo}`,
    );
    const enteraYa =
      estado === 200 &&
      cuerpo.amount === monto.centimos &&
      cuerpo.amount_refunded === monto.centimos &&
      cuerpo.current_amount === 0;
    if (!enteraYa) return undefined;
    const devoluciones = await leerLista(this.cliente, '/refunds?limit=100');
    const suya = devoluciones
      .filter(esDevolucion)
      .find(
        (d) => d.charge_id === codigoDeCargo && d.amount === monto.centimos,
      );
    return suya?.id;
  }
}

function cuerpoDelCargo(cobro: CobroParaLaPasarela): Record<string, unknown> {
  const { pagador, dispositivo, autenticacion } = cobro;
  return {
    amount: cobro.monto.centimos,
    currency_code: 'PEN',
    email: pagador.correo,
    source_id: cobro.token,
    capture: true,
    description: `Reserva ${cobro.codigoDeReserva} en La Previa`,
    metadata: {
      intento_id: String(cobro.intentoId),
      reserva: cobro.codigoDeReserva,
    },
    antifraud_details: {
      first_name: pagador.nombres,
      last_name: pagador.apellidos,
      phone_number: pagador.celular,
      ...(dispositivo && { device_finger_print_id: dispositivo }),
    },
    ...(autenticacion && { authentication_3DS: autenticacion }),
  };
}

/**
 * Un cargo creado y aprobado de ese intento es un cobro; un pedido de verificación espera al
 * banco; un error de Culqi (4xx) es un rechazo sin cobro. Lo demás no se sabe: se consulta.
 */
function leerRespuestaDelCargo(
  { estado, cuerpo }: RespuestaDeCulqi,
  cobro: CobroParaLaPasarela,
): RespuestaDelCobro {
  if (estado === 201 && esCargoAprobado(cuerpo)) {
    const intento = { ...cobro, centimos: cobro.monto.centimos };
    if (esDelIntento(cuerpo, intento))
      return { aprobado: true, codigoDeCargo: cuerpo.id };
  }
  if (estado === 200 && cuerpo.action_code === 'REVIEW')
    return { aprobado: false, pideAutenticacion: true };
  if (estado >= 400 && estado < 500 && cuerpo.object === 'error')
    return { aprobado: false, mensaje: mensajeParaQuienPaga(cuerpo) };
  throw new Error('Culqi respondió algo que no se esperaba.');
}

function mensajeParaQuienPaga(error: Record<string, unknown>): string {
  const delBanco =
    RECHAZOS_DEL_BANCO.includes(String(error.type)) &&
    typeof error.user_message === 'string' &&
    error.user_message.trim();
  return delBanco ? String(error.user_message).trim() : SIN_PROCESAR;
}

function mensajeDelError(cuerpo: Record<string, unknown>, porDefecto: string) {
  return typeof cuerpo.merchant_message === 'string'
    ? cuerpo.merchant_message.slice(0, 300)
    : porDefecto;
}
