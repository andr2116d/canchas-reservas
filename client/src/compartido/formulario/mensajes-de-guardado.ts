/** Qué confirma el aviso flotante al guardar una regla con versiones. */
export interface MensajesDeGuardado {
  /** Se guardó una versión nueva. */
  guardado: string;
  /** Tenía los mismos valores: no se creó otra versión. */
  sinCambios: string;
}

/** El mensaje que corresponde según si el guardado cambió algo. */
export function mensajeDeGuardado(cambio: boolean, mensajes: MensajesDeGuardado): string {
  return cambio ? mensajes.guardado : mensajes.sinCambios;
}
