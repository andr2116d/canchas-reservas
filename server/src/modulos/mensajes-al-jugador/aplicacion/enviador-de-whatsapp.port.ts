export const ENVIADOR_DE_WHATSAPP = Symbol('ENVIADOR_DE_WHATSAPP');

/** Un mensaje de plantilla para un celular, con sus parámetros y la ruta del botón. */
export interface WhatsappPorEnviar {
  /** Con código de país y sin «+»: 51987654321. */
  para: string;
  plantilla: string;
  parametros: string[];
  ruta: string;
  autenticacion?: true;
}

/** Envía por WhatsApp. Devuelve el código del mensaje; lanza un error con el motivo si no se envió. */
export interface EnviadorDeWhatsapp {
  readonly modo: 'REGISTRO' | 'META' | 'BAILEYS';
  enviar(mensaje: WhatsappPorEnviar): Promise<{ codigo: string }>;
}
