export const PERMISO_DE_WHATSAPP = Symbol('PERMISO_DE_WHATSAPP');

export interface EstadoDelPermiso {
  /** Desde cuándo acepta recibir WhatsApp; vacío si no. */
  desde: Date | null;
  /** El celular de la cuenta, sin código de país; vacío si no tiene. */
  celular: string | null;
}

/** Si el jugador acepta recibir por WhatsApp los avisos de sus reservas. */
export interface PermisoDeWhatsapp {
  consultar(usuarioId: number): Promise<EstadoDelPermiso | null>;
  /** Guarda desde cuándo acepta; con `null` lo retira y deja sin enviar los WhatsApp pendientes. */
  guardar(usuarioId: number, desde: Date | null): Promise<void>;
}
