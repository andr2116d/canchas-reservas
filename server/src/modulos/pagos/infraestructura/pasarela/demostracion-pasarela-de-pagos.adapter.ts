import type {
  CobroParaLaPasarela,
  EstadoDeLaOrden,
  ImagenDelQr,
  OrdenCreada,
  OrdenParaLaPasarela,
  PasarelaDePagos,
  RespuestaDeLaPasarela,
} from '../../aplicacion/pasarela-de-pagos.port';

/** Lo que envía la pantalla de demostración al simular un pago aprobado o rechazado. */
export const TOKEN_APROBADO = 'demostracion-aprobado';
export const TOKEN_RECHAZADO = 'demostracion-rechazado';

const RECHAZADO = 'Pago de prueba rechazado. No se cobró nada.';

// Un recuadro que no se puede escanear: en demostración nadie paga un QR de verdad.
const IMAGEN_DE_DEMOSTRACION = Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240">' +
    '<rect width="240" height="240" rx="16" fill="#f4f7f4" stroke="#1f5c3d" stroke-width="4" stroke-dasharray="12 8"/>' +
    '<text x="120" y="112" text-anchor="middle" font-family="sans-serif" font-size="18" fill="#1f5c3d">QR de demostración</text>' +
    '<text x="120" y="140" text-anchor="middle" font-family="sans-serif" font-size="14" fill="#1f5c3d">No se cobra dinero</text>' +
    '</svg>',
);

/**
 * Pasarela de demostración, mientras no haya llaves de la pasarela real: no pide datos de tarjeta
 * ni cobra dinero. Aprueba solo el token de prueba aprobado.
 */
export class DemostracionPasarelaDePagosAdapter implements PasarelaDePagos {
  readonly modo = 'DEMOSTRACION' as const;
  readonly credenciales = null;
  readonly largoMaximoDelCorreo = null;

  cobrar(cobro: CobroParaLaPasarela): Promise<RespuestaDeLaPasarela> {
    return Promise.resolve(
      cobro.token === TOKEN_APROBADO
        ? { aprobado: true, codigoDeCargo: `demo_${cobro.intentoId}` }
        : { aprobado: false, mensaje: RECHAZADO },
    );
  }

  /** El resultado simulado va en el código de la orden: se paga o vence al consultarla. */
  crearOrden(orden: OrdenParaLaPasarela): Promise<OrdenCreada> {
    const resultado = orden.token === TOKEN_RECHAZADO ? 'vence' : 'paga';
    return Promise.resolve({
      codigoDeOrden: `demo_ord_${resultado}_${orden.intentoId}`,
      qr: 'demostracion',
    });
  }

  consultarOrden(codigoDeOrden: string): Promise<EstadoDeLaOrden> {
    return Promise.resolve(
      codigoDeOrden.startsWith('demo_ord_vence_') ? 'VENCIDA' : 'PAGADA',
    );
  }

  imagenDelQr(_qr: string): Promise<ImagenDelQr> {
    return Promise.resolve({
      tipo: 'image/svg+xml',
      contenido: IMAGEN_DE_DEMOSTRACION,
    });
  }

  devolver({
    codigoDeCargo,
  }: Parameters<PasarelaDePagos['devolver']>[0]): Promise<{
    codigoDeDevolucion: string;
  }> {
    return Promise.resolve({ codigoDeDevolucion: `demo_dev_${codigoDeCargo}` });
  }

  consultar(): Promise<RespuestaDeLaPasarela> {
    return Promise.resolve({
      aprobado: false,
      mensaje: 'El pago no se completó. No se cobró nada.',
    });
  }
}
