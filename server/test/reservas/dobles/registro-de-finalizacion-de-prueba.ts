import type { RegistroDeFinalizacion } from '../../../src/modulos/reservas/aplicacion/registro-de-finalizacion.port';
import type {
  Cierre,
  ReservaParaFinalizar,
} from '../../../src/modulos/reservas/dominio/finalizacion-del-turno';
import { ReservaNoEncontradaError } from '../../../src/modulos/reservas/dominio/reserva-no-encontrada.error';

/** Las reservas en memoria; cada cierre queda con su autor. */
export class RegistroDeFinalizacionDePrueba implements RegistroDeFinalizacion {
  readonly cierres: (Cierre & { codigo: string; autor: number })[] = [];
  readonly consultados: string[] = [];

  constructor(private readonly reservas: ReservaParaFinalizar[]) {}

  buscar(codigo: string) {
    this.consultados.push(codigo);
    return Promise.resolve(this.reservas.find((r) => r.codigo === codigo));
  }

  registrar(
    codigo: string,
    autor: number,
    decidir: (reserva: ReservaParaFinalizar) => Cierre,
  ) {
    const reserva = this.reservas.find((r) => r.codigo === codigo);
    if (!reserva) return Promise.reject(new ReservaNoEncontradaError());
    try {
      const cierre = decidir(reserva);
      reserva.estado = 'FINALIZADA';
      this.cierres.push({ ...cierre, codigo, autor });
      return Promise.resolve(cierre);
    } catch (error) {
      return Promise.reject(error as Error);
    }
  }
}
