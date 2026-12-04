import type { Hecho } from '../dominio/hecho';
import type { WhatsappPorEnviar } from './enviador-de-whatsapp.port';

export const MENSAJES_AL_JUGADOR = Symbol('MENSAJES_AL_JUGADOR');

/** A quién se le cuenta: su correo y, si aceptó WhatsApp, su celular. */
export interface DestinatarioDelHecho {
  correo: string;
  /** Con código de país y sin «+»; vacío si no aceptó recibir WhatsApp. */
  whatsapp: string | null;
}

export interface HechoPorContar extends Hecho {
  destinatario: DestinatarioDelHecho;
}

/** Un WhatsApp guardado en la bandeja, con los intentos que ya se hicieron. */
export interface WhatsappEnCola extends WhatsappPorEnviar {
  id: number;
  intentos: number;
}

export type ResultadoDelWhatsapp =
  { enviado: true; codigo: string } | { enviado: false; error: string };

/** Los hechos de las reservas que falta contarle al jugador y la bandeja de salida de WhatsApp. */
export interface MensajesAlJugador {
  /** Lo que pasó y aún no se contó: avisos nuevos, turnos separados, plazos y recordatorios. */
  hechosPorContar(ahora: Date, limite: number): Promise<HechoPorContar[]>;
  /**
   * Anota el hecho como contado y deja su WhatsApp en la bandeja, en la misma operación. Si otro
   * ya lo anotó (clave repetida), devuelve false y no hace nada.
   */
  anotar(
    hecho: HechoPorContar,
    whatsapp: WhatsappPorEnviar | null,
    ahora: Date,
  ): Promise<boolean>;
  /** Toma el siguiente WhatsApp por enviar (bloqueado), lo envía con `hacer` y guarda el resultado. */
  conElSiguienteWhatsapp(
    hacer: (whatsapp: WhatsappEnCola) => Promise<ResultadoDelWhatsapp>,
    ahora: Date,
  ): Promise<ResultadoDelWhatsapp | undefined>;
}
