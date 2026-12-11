import type {
  EnviadorDeWhatsapp,
  WhatsappPorEnviar,
} from '../../../aplicacion/enviador-de-whatsapp.port';
import { textoDelWhatsapp } from '../../../dominio/texto-del-whatsapp';
import type { ConexionDeBaileys } from './conexion-de-baileys';

/**
 * Envía cada aviso desde el número vinculado por WhatsApp Web (Baileys), como texto: el cuerpo de
 * su plantilla con el enlace a la reserva. Solo para la demo: WhatsApp no aprueba esta vía.
 */
export class BaileysDeWhatsappAdapter implements EnviadorDeWhatsapp {
  readonly modo = 'BAILEYS' as const;

  constructor(
    private readonly conexion: Pick<ConexionDeBaileys, 'enviarTexto'>,
    private readonly urlPublica: string,
  ) {}

  async enviar(mensaje: WhatsappPorEnviar): Promise<{ codigo: string }> {
    const texto = mensaje.autenticacion
      ? `El código de La Previa es ${mensaje.parametros[0]}. Vence en 10 minutos. No lo compartas.`
      : textoDelWhatsapp(mensaje, this.urlPublica);
    return { codigo: await this.conexion.enviarTexto(mensaje.para, texto) };
  }
}
