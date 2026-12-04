import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';
import type { PermisoDeWhatsapp } from './permiso-de-whatsapp.port';

export interface PermisoVisible {
  acepta: boolean;
  desde: Date | null;
  /** Solo los últimos 4 dígitos, para que se reconozca sin mostrarlo entero. */
  celular: string | null;
}

const VISIBLES = 4;

/**
 * El jugador acepta o retira los avisos de sus reservas por WhatsApp, como pide Meta (opt-in) y
 * la Ley 29733. Aceptar de nuevo conserva la fecha en que aceptó por primera vez.
 */
export class ElegirAvisosPorWhatsappUseCase {
  constructor(
    private readonly permiso: PermisoDeWhatsapp,
    private readonly reloj: Reloj,
  ) {}

  async consultar(usuarioId: number): Promise<PermisoVisible | null> {
    const estado = await this.permiso.consultar(usuarioId);
    if (!estado) return null;
    const { desde, celular } = estado;
    return {
      acepta: desde !== null,
      desde,
      celular:
        celular &&
        '•'.repeat(celular.length - VISIBLES) + celular.slice(-VISIBLES),
    };
  }

  /** Devuelve false si la cuenta no existe. */
  async elegir(usuarioId: number, acepta: boolean): Promise<boolean> {
    const estado = await this.permiso.consultar(usuarioId);
    if (!estado) return false;
    if (acepta && !estado.celular)
      throw new ValorInvalidoError(
        'Agrega un celular a la cuenta para recibir WhatsApp.',
      );
    if (acepta === (estado.desde !== null)) return true;
    await this.permiso.guardar(usuarioId, acepta ? this.reloj.ahora() : null);
    return true;
  }
}
