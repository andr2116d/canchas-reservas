import { Logger } from '@nestjs/common';
import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import type { Correo } from '../../correo/dominio/correo';
import { PLANTILLAS } from '../dominio/plantillas-de-whatsapp';
import { type CorreoRedactado, redactar } from '../dominio/redaccion';
import type {
  EnviadorDeWhatsapp,
  WhatsappPorEnviar,
} from './enviador-de-whatsapp.port';
import type {
  HechoPorContar,
  MensajesAlJugador,
  ResultadoDelWhatsapp,
} from './mensajes-al-jugador.port';

// Por vuelta, para que una vuelta no se alargue; lo que falte sigue en la próxima.
const POR_VUELTA = 50;
const LARGO_DEL_ERROR = 300;

interface Dependencias {
  mensajes: MensajesAlJugador;
  correo: { ejecutar(correo: Correo): Promise<void> };
  whatsapp: EnviadorDeWhatsapp;
  reloj: Reloj;
  urlPublica: string;
  /** Fuera de producción, todo WhatsApp va a este número (el que Meta deja probar). */
  destinoDePrueba: string | null;
}

const escapar = (texto: string) =>
  texto
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

function aCorreo(
  para: string,
  { asunto, parrafos, enlace }: CorreoRedactado,
): Correo {
  const html =
    '<div style="font-family:Arial,sans-serif;color:#13261e;line-height:1.5">' +
    parrafos.map((p) => `<p>${escapar(p)}</p>`).join('') +
    `<p><a href="${escapar(enlace.url)}">${escapar(enlace.texto)}</a></p><p>La Previa</p></div>`;
  return {
    para,
    asunto,
    texto: [...parrafos, `${enlace.texto}: ${enlace.url}`, 'La Previa'].join(
      '\n\n',
    ),
    html,
  };
}

/**
 * Le cuenta al jugador lo que pasó con sus reservas: por correo siempre y por WhatsApp si lo
 * aceptó. Cada hecho se anota una sola vez antes de contarlo; un WhatsApp que falla se reintenta.
 */
export class ContarHechosUseCase {
  private readonly registro = new Logger('MensajesAlJugador');

  constructor(private readonly d: Dependencias) {}

  async ejecutar(): Promise<void> {
    const ahora = this.d.reloj.ahora();
    for (const hecho of await this.d.mensajes.hechosPorContar(
      ahora,
      POR_VUELTA,
    ))
      await this.contar(hecho, ahora);
    await this.enviarWhatsapps();
  }

  private async contar(hecho: HechoPorContar, ahora: Date): Promise<void> {
    const { correo, whatsapp } = redactar(hecho, this.d.urlPublica);
    const para = this.d.destinoDePrueba ?? hecho.destinatario.whatsapp;
    const porWhatsapp: WhatsappPorEnviar | null =
      hecho.destinatario.whatsapp && para
        ? {
            para,
            plantilla: PLANTILLAS[whatsapp.plantilla].nombre,
            parametros: whatsapp.parametros,
            ruta: whatsapp.ruta,
          }
        : null;
    if (!(await this.d.mensajes.anotar(hecho, porWhatsapp, ahora))) return;
    if (correo)
      await this.d.correo.ejecutar(aCorreo(hecho.destinatario.correo, correo));
  }

  private async enviarWhatsapps(): Promise<void> {
    const ahora = this.d.reloj.ahora();
    for (let vuelta = 0; vuelta < POR_VUELTA; vuelta += 1) {
      const hecho = await this.d.mensajes.conElSiguienteWhatsapp(
        (mensaje) => this.enviar(mensaje),
        ahora,
      );
      if (!hecho) return;
    }
  }

  private async enviar(
    mensaje: WhatsappPorEnviar,
  ): Promise<ResultadoDelWhatsapp> {
    try {
      const { codigo } = await this.d.whatsapp.enviar(mensaje);
      return { enviado: true, codigo };
    } catch (error) {
      const texto = error instanceof Error ? error.message : String(error);
      this.registro.warn(`WhatsApp ${mensaje.plantilla} sin enviar: ${texto}`);
      return { enviado: false, error: texto.slice(0, LARGO_DEL_ERROR) };
    }
  }
}
