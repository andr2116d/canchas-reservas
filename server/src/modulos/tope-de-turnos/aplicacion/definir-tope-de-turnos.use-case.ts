import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import { validarCampos } from '../../../compartido/dominio/validar-campos';
import { decidirGuardado } from '../dominio/guardado-del-tope';
import { TopeDeTurnos } from '../dominio/tope-de-turnos.value-object';
import type { TopeDeTurnosRepository } from '../dominio/tope-de-turnos.repository';
import { aVista, type VistaDelTope } from './vista-del-tope';

export interface DatosDelTope {
  turnos: string;
  /** La versión sobre la que se editó; vacía si se editó sobre el tope por defecto. */
  versionLeida: number | null;
}

/**
 * Define cuántos turnos seguidos puede tener una reserva hecha en la web. Rige para las
 * reservas nuevas. Guardar el mismo tope no es un cambio, y no pisa el de otra persona.
 */
export class DefinirTopeDeTurnosUseCase {
  constructor(
    private readonly topes: Pick<TopeDeTurnosRepository, 'guardarSegun'>,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(
    datos: DatosDelTope,
    administradorId: number,
  ): Promise<{ cambio: boolean; vigente: VistaDelTope }> {
    const { turnos: tope } = validarCampos({
      turnos: () => TopeDeTurnos.crear(datos.turnos),
    });
    const { cambio, vigente } = await this.topes.guardarSegun(
      (actual) =>
        decidirGuardado(actual, { tope, versionLeida: datos.versionLeida }),
      { id: administradorId, en: this.reloj.ahora() },
    );
    return { cambio, vigente: aVista(vigente) };
  }
}
