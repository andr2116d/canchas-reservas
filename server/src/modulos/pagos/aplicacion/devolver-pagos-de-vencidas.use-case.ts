import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import type { AvisosDePago } from './avisos-de-pago.port';
import type {
  DevolucionEnLinea,
  DevolucionesEnLinea,
  ResultadoDeLaDevolucion,
} from './devoluciones-en-linea.port';
import type { PasarelaDePagos } from './pasarela-de-pagos.port';

// Tope por vuelta, para que una vuelta no se alargue; lo que falte sigue en la próxima.
const MAXIMO_POR_VUELTA = 50;
const LARGO_DEL_MENSAJE = 300;

interface Dependencias {
  devoluciones: DevolucionesEnLinea;
  pasarela: Pick<PasarelaDePagos, 'devolver'>;
  avisos: Pick<AvisosDePago, 'pagoDevuelto'>;
  reloj: Reloj;
}

/**
 * Devuelve a su tarjeta o Yape lo cobrado en las reservas que vencieron sin completar el adelanto.
 * Una devolución que falla queda pendiente para la próxima vuelta. Devuelve cuántas se hicieron.
 */
export class DevolverPagosDeVencidasUseCase {
  constructor(private readonly dependencias: Dependencias) {}

  async ejecutar(): Promise<number> {
    const { devoluciones, avisos, reloj } = this.dependencias;
    const ahora = reloj.ahora();
    await devoluciones.prepararLasDeVencidas(ahora);
    let hechas = 0;
    for (let vuelta = 0; vuelta < MAXIMO_POR_VUELTA; vuelta += 1) {
      const hecha = await devoluciones.conLaSiguiente(
        (devolucion) => this.pedir(devolucion),
        ahora,
      );
      if (!hecha) break;
      if (!hecha.resultado.devuelta) continue;
      hechas += 1;
      const { codigoDeReserva, titularId } = hecha.devolucion;
      await avisos.pagoDevuelto(codigoDeReserva, titularId);
    }
    return hechas;
  }

  private async pedir(
    devolucion: DevolucionEnLinea,
  ): Promise<ResultadoDeLaDevolucion> {
    try {
      const { codigoDeDevolucion } =
        await this.dependencias.pasarela.devolver(devolucion);
      return { devuelta: true, codigoDeDevolucion };
    } catch (error) {
      const mensaje = error instanceof Error ? error.message : String(error);
      return { devuelta: false, mensaje: mensaje.slice(0, LARGO_DEL_MENSAJE) };
    }
  }
}
