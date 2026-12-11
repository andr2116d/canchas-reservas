import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import {
  ConflictoError,
  NoEncontradoError,
} from '../../../compartido/dominio/dominio.error';
import type { AvisosDePago } from './avisos-de-pago.port';
import type {
  DevolucionEnLinea,
  DevolucionesEnLinea,
  ResultadoDeLaDevolucion,
} from './devoluciones-en-linea.port';
import type { PasarelaDePagos } from './pasarela-de-pagos.port';

const LARGO_DEL_MENSAJE = 300;

interface Dependencias {
  devoluciones: Pick<DevolucionesEnLinea, 'reintentarFallida'>;
  pasarela: Pick<PasarelaDePagos, 'devolver'>;
  avisos: Pick<AvisosDePago, 'pagoDevuelto'>;
  reloj: Reloj;
}

export interface RespuestaDeReintentoDeDevolucion {
  id: number;
  estado: 'DEVUELTA' | 'PENDIENTE' | 'FALLIDA';
  mensaje: string | null;
}

/**
 * Reintenta manualmente una devolución en línea que quedó fallida tras agotar sus
 * intentos automáticos, deja rastro de quién lo pidió y avisa al titular si pasa.
 */
export class ReintentarDevolucionEnLineaUseCase {
  constructor(private readonly d: Dependencias) {}

  async ejecutar(
    id: number,
    administradorId: number,
  ): Promise<RespuestaDeReintentoDeDevolucion> {
    const paso = await this.d.devoluciones.reintentarFallida(
      id,
      administradorId,
      (devolucion) => this.pedir(devolucion),
      this.d.reloj.ahora(),
    );
    if (paso.tipo === 'NO_ENCONTRADA') {
      throw new NoEncontradoError('No se encontró esa devolución en línea.');
    }
    if (paso.tipo === 'NO_FALLIDA') {
      throw new ConflictoError('Esa devolución ya no está fallida.', {});
    }
    if (paso.resultado.devuelta) {
      await this.d.avisos.pagoDevuelto(
        paso.devolucion.codigoDeReserva,
        paso.devolucion.titularId,
      );
    }
    return {
      id,
      estado: paso.estadoFinal,
      mensaje: paso.resultado.devuelta ? null : paso.resultado.mensaje,
    };
  }

  private async pedir(
    devolucion: DevolucionEnLinea,
  ): Promise<ResultadoDeLaDevolucion> {
    try {
      const { codigoDeDevolucion } = await this.d.pasarela.devolver(devolucion);
      return { devuelta: true, codigoDeDevolucion };
    } catch (error) {
      const mensaje = error instanceof Error ? error.message : String(error);
      return { devuelta: false, mensaje: mensaje.slice(0, LARGO_DEL_MENSAJE) };
    }
  }
}
