import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import {
  DatosDelLocal,
  type EntradaDelLocal,
} from '../dominio/datos-del-local';
import type { DatosDelLocalRepository } from '../dominio/datos-del-local.repository';
import { aVista, type VistaDelLocal } from './vista-del-local';

/**
 * Guarda los datos del local como una versión nueva. Rige para lo que se registre después:
 * cada hoja de reclamación guarda la suya. Guardar los mismos datos no es un cambio.
 */
export class DefinirDatosDelLocalUseCase {
  constructor(
    private readonly repositorio: Pick<
      DatosDelLocalRepository,
      'guardarSiCambia'
    >,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(
    entrada: EntradaDelLocal,
    administradorId: number,
  ): Promise<{ cambio: boolean; vigente: VistaDelLocal }> {
    const datos = DatosDelLocal.crear(entrada);
    const { cambio, version } = await this.repositorio.guardarSiCambia(
      datos,
      administradorId,
      this.reloj.ahora(),
    );
    return { cambio, vigente: aVista(version) };
  }
}
