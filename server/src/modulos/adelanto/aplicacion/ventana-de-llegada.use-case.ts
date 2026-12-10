import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import { validarCampos } from '../../../compartido/dominio/validar-campos';
import { decidirGuardado } from '../dominio/guardado-de-la-ventana';
import {
  leerMinutos,
  type VentanaDeLlegada,
  VENTANA_INICIAL,
} from '../dominio/ventana-de-llegada';
import type { VentanasDeLlegada } from '../dominio/ventanas-de-llegada.repository';

/** La ventana que se quiere guardar y la versión sobre la que se editó (vacía si era la inicial). */
export interface DatosDeLaVentana extends VentanaDeLlegada {
  versionLeida: number | null;
}

/**
 * Consulta y define cuánto antes y después del inicio de un turno se hace el check-in. Cada
 * reserva nueva guarda la versión vigente; guardar los mismos minutos no es un cambio, y no
 * pisa la ventana que otra persona guardó mientras se editaba.
 */
export class VentanaDeLlegadaUseCase {
  constructor(
    private readonly versiones: VentanasDeLlegada,
    private readonly reloj: Reloj,
  ) {}

  async consultar() {
    const historial = await this.versiones.historial();
    return {
      inicial: VENTANA_INICIAL,
      vigente: historial[0] ?? null,
      historial,
    };
  }

  async definir(datos: DatosDeLaVentana, autorId: number) {
    const ventana = validarCampos({
      minutosAntes: () => leerMinutos(datos.minutosAntes),
      minutosDespues: () => leerMinutos(datos.minutosDespues),
    });
    const cambio = await this.versiones.guardarSegun(
      (actual) =>
        decidirGuardado(actual, { ventana, versionLeida: datos.versionLeida }),
      { id: autorId, en: this.reloj.ahora() },
    );
    return { cambio, ...(await this.consultar()) };
  }
}
