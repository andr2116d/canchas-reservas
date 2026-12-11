import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import { validarCampos } from '../../../compartido/dominio/validar-campos';
import type { AdelantoRepository } from '../dominio/adelanto.repository';
import { decidirGuardado } from '../dominio/guardado-del-adelanto';
import { PorcentajeDeAdelanto } from '../dominio/porcentaje-de-adelanto.value-object';
import { aVista, type VistaDelAdelanto } from './vista-del-adelanto';

export interface DatosDelAdelanto {
  porcentaje: string;
  /** La versión sobre la que se editó; vacía si todavía no había un adelanto guardado. */
  versionLeida: number | null;
}

/**
 * Define el adelanto mínimo del local. Rige para las reservas que se creen después; las ya
 * creadas conservan el suyo. Guardar el mismo valor no es un cambio, y no pisa el adelanto que
 * otra persona guardó mientras se editaba.
 */
export class DefinirAdelantoUseCase {
  constructor(
    private readonly adelantos: Pick<AdelantoRepository, 'guardarSegun'>,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(
    datos: DatosDelAdelanto,
    administradorId: number,
  ): Promise<{ cambio: boolean; vigente: VistaDelAdelanto }> {
    const { porcentaje } = validarCampos({
      porcentaje: () => PorcentajeDeAdelanto.crear(datos.porcentaje),
    });
    const { cambio, vigente } = await this.adelantos.guardarSegun(
      (actual) =>
        decidirGuardado(actual, {
          porcentaje,
          versionLeida: datos.versionLeida,
        }),
      { id: administradorId, en: this.reloj.ahora() },
    );
    // Sin adelanto por defecto, un guardado que no lanza siempre deja una versión vigente.
    if (!vigente) throw new Error('El adelanto quedó sin versión vigente.');
    return { cambio, vigente: aVista(vigente) };
  }
}
