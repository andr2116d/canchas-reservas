import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import { validarCampos } from '../../../compartido/dominio/validar-campos';
import {
  leerMinutos,
  type VentanaDeLlegada,
  VENTANA_INICIAL,
} from '../dominio/ventana-de-llegada';
import type { VentanasDeLlegada } from '../dominio/ventanas-de-llegada.repository';

/**
 * Consulta y define cuánto antes y después del inicio de un turno se hace el check-in. Cada
 * reserva nueva guarda la versión vigente; guardar los mismos minutos no es un cambio.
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

  async definir(datos: VentanaDeLlegada, autorId: number) {
    const ventana = validarCampos({
      minutosAntes: () => leerMinutos(datos.minutosAntes),
      minutosDespues: () => leerMinutos(datos.minutosDespues),
    });
    const cambio = await this.versiones.guardar(
      ventana,
      autorId,
      this.reloj.ahora(),
    );
    return { cambio, ...(await this.consultar()) };
  }
}
