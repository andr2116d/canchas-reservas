import type {
  CobroParaLaPasarela,
  PasarelaDePagos,
  RespuestaDeLaPasarela,
} from '../../aplicacion/pasarela-de-pagos.port';

/** Lo que envía la pantalla de demostración al simular un pago aprobado o rechazado. */
export const TOKEN_APROBADO = 'demostracion-aprobado';
export const TOKEN_RECHAZADO = 'demostracion-rechazado';

const RECHAZADO = 'Pago de prueba rechazado. No se cobró nada.';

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
