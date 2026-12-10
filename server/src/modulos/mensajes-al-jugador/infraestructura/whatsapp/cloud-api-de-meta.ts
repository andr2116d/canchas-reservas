import type {
  EnviadorDeWhatsapp,
  WhatsappPorEnviar,
} from '../../aplicacion/enviador-de-whatsapp.port';

export interface ConfiguracionDeMeta {
  idDelNumero: string;
  token: string;
  version: string;
}

const ESPERA = 20_000;
// Las plantillas de La Previa se crean en español.
const IDIOMA = 'es';

/**
 * Envía plantillas por la Cloud API oficial de WhatsApp (POST /{id-del-número}/messages), con el
 * token de un usuario del sistema. La ruta va como sufijo del botón con URL de la plantilla.
 */
export class CloudApiDeMetaAdapter implements EnviadorDeWhatsapp {
  readonly modo = 'META' as const;

  constructor(
    private readonly configuracion: ConfiguracionDeMeta,
    private readonly pedirHttp: typeof fetch = fetch,
  ) {}

  async enviar(mensaje: WhatsappPorEnviar): Promise<{ codigo: string }> {
    const { idDelNumero, token, version } = this.configuracion;
    const respuesta = await this.pedirHttp(
      `https://graph.facebook.com/${version}/${idDelNumero}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(cuerpoDelMensaje(mensaje)),
        signal: AbortSignal.timeout(ESPERA),
      },
    ).catch(() => {
      throw new Error('Meta no respondió.');
    });
    const cuerpo = (await respuesta.json().catch(() => ({}))) as {
      messages?: { id?: string }[];
      error?: { message?: string; code?: number };
    };
    const codigo = cuerpo.messages?.[0]?.id;
    if (respuesta.ok && codigo) return { codigo };
    const error = cuerpo.error;
    throw new Error(
      `Meta rechazó el mensaje (${error?.code ?? respuesta.status}): ${error?.message ?? 'sin detalle'}`,
    );
  }
}

function cuerpoDelMensaje({
  para,
  plantilla,
  parametros,
  ruta,
  autenticacion,
}: WhatsappPorEnviar) {
  return {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: para,
    type: 'template',
    template: {
      name: plantilla,
      language: { code: IDIOMA },
      components: [
        {
          type: 'body',
          parameters: parametros.map((text) => ({ type: 'text', text })),
        },
        {
          type: 'button',
          sub_type: 'url',
          index: '0',
          parameters: [
            { type: 'text', text: autenticacion ? parametros[0] : ruta },
          ],
        },
      ],
    },
  };
}
