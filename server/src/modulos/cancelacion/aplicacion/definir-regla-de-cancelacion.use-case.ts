import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import { decidirGuardado } from '../dominio/guardado-de-la-regla';
import {
  type DatosDelRango,
  ReglaDeCancelacion,
} from '../dominio/regla-de-cancelacion';
import type { ReglaDeCancelacionRepository } from '../dominio/regla-de-cancelacion.repository';
import { aVista, type VistaDeLaRegla } from './vista-de-la-regla';

export interface DatosDeLaRegla {
  rangos: DatosDelRango[];
}

/** La regla como se escribió y la versión sobre la que se editó (vacía si no había una guardada). */
export interface PedidoDeLaRegla extends DatosDeLaRegla {
  versionLeida: number | null;
}

/**
 * Define la regla de cancelación del local. Rige para las reservas que se creen después; las
 * ya creadas conservan la suya. Guardar los mismos valores no es un cambio, y no pisa la regla
 * que otra persona guardó mientras se editaba.
 */
export class DefinirReglaDeCancelacionUseCase {
  constructor(
    private readonly reglas: Pick<ReglaDeCancelacionRepository, 'guardarSegun'>,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(
    pedido: PedidoDeLaRegla,
    administradorId: number,
  ): Promise<{ cambio: boolean; vigente: VistaDeLaRegla }> {
    const regla = ReglaDeCancelacion.crear(pedido.rangos);
    const { cambio, vigente } = await this.reglas.guardarSegun(
      (actual) =>
        decidirGuardado(actual, { regla, versionLeida: pedido.versionLeida }),
      { id: administradorId, en: this.reloj.ahora() },
    );
    // Sin regla por defecto, un guardado que no lanza siempre deja una versión vigente.
    if (!vigente) throw new Error('La regla quedó sin versión vigente.');
    return { cambio, vigente: aVista(vigente) };
  }
}
