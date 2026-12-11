import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import {
  DatosDelLocal,
  type EntradaDelLocal,
} from '../dominio/datos-del-local';
import type { DatosDelLocalRepository } from '../dominio/datos-del-local.repository';
import { decidirGuardado } from '../dominio/guardado-de-los-datos';
import { aVista, type VistaDelLocal } from './vista-del-local';

/** Los datos como se escribieron y la versión sobre la que se editaron (vacía si no había). */
export interface PedidoDelLocal extends EntradaDelLocal {
  versionLeida: number | null;
}

/**
 * Guarda los datos del local como una versión nueva. Rige para lo que se registre después: cada
 * hoja de reclamación guarda la suya. Guardar los mismos datos no es un cambio, y no pisa los que
 * otra persona guardó mientras se editaban.
 */
export class DefinirDatosDelLocalUseCase {
  constructor(
    private readonly repositorio: Pick<DatosDelLocalRepository, 'guardarSegun'>,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(
    pedido: PedidoDelLocal,
    administradorId: number,
  ): Promise<{ cambio: boolean; vigente: VistaDelLocal }> {
    const datos = DatosDelLocal.crear(pedido);
    const { cambio, vigente } = await this.repositorio.guardarSegun(
      (actual) =>
        decidirGuardado(actual, { datos, versionLeida: pedido.versionLeida }),
      { id: administradorId, en: this.reloj.ahora() },
    );
    // Sin datos por defecto, un guardado que no lanza siempre deja una versión vigente.
    if (!vigente)
      throw new Error('Los datos del local quedaron sin versión vigente.');
    return { cambio, vigente: aVista(vigente) };
  }
}
