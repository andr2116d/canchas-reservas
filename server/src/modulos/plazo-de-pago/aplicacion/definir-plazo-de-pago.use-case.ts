import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import { validarCampos } from '../../../compartido/dominio/validar-campos';
import { decidirGuardado } from '../dominio/guardado-del-plazo';
import { MinutosParaPagar } from '../dominio/minutos-para-pagar.value-object';
import type { PlazoDePagoRepository } from '../dominio/plazo-de-pago.repository';
import { aVista, type VistaDelPlazo } from './vista-del-plazo';

export interface DatosDelPlazo {
  minutos: string;
  /** La versión sobre la que se editó; vacía si se editó sobre el plazo por defecto. */
  versionLeida: number | null;
}

/**
 * Define cuánto tiempo hay para pagar el adelanto. Rige para las reservas que se creen
 * después: cada una guarda su vencimiento. Guardar los mismos minutos no es un cambio, y no
 * pisa el plazo que otra persona guardó mientras se editaba.
 */
export class DefinirPlazoDePagoUseCase {
  constructor(
    private readonly plazos: Pick<PlazoDePagoRepository, 'guardarSegun'>,
    private readonly reloj: Reloj,
  ) {}

  /** Devuelve si cambió y la versión que rige; vacía si sigue el plazo por defecto. */
  async ejecutar(
    datos: DatosDelPlazo,
    administradorId: number,
  ): Promise<{ cambio: boolean; vigente: VistaDelPlazo | null }> {
    const { minutos } = validarCampos({
      minutos: () => MinutosParaPagar.crear(datos.minutos),
    });
    const { cambio, vigente } = await this.plazos.guardarSegun(
      (actual) =>
        decidirGuardado(actual, { minutos, versionLeida: datos.versionLeida }),
      { id: administradorId, en: this.reloj.ahora() },
    );
    return { cambio, vigente: vigente ? aVista(vigente) : null };
  }
}
