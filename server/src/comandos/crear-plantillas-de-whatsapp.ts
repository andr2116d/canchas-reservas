import { PLANTILLAS } from '../modulos/mensajes-al-jugador/dominio/plantillas-de-whatsapp';
import {
  cuerpoDeLaPlantilla,
  leerUrlDeLosBotones,
} from '../modulos/mensajes-al-jugador/infraestructura/whatsapp/plantillas-en-meta';

const VERSION = process.env.WHATSAPP_VERSION?.trim() || 'v27.0';

/**
 * Manda a revisión de Meta las plantillas de La Previa, con la web pública de los botones:
 * `npm run whatsapp:plantillas -w server -- https://laprevia.andr2116d.online`. Lee la cuenta y el
 * token de server/.env; una plantilla que ya existe se informa y no se toca.
 */
async function crearPlantillas(): Promise<void> {
  try {
    process.loadEnvFile();
  } catch {
    // Sin .env se usan las variables del entorno.
  }
  const cuenta = process.env.WHATSAPP_ID_DE_LA_CUENTA?.trim();
  const token = process.env.WHATSAPP_TOKEN?.trim();
  if (!cuenta || !token)
    throw new Error(
      'Faltan WHATSAPP_ID_DE_LA_CUENTA y WHATSAPP_TOKEN en server/.env.',
    );
  const url = leerUrlDeLosBotones(process.argv[2]);
  for (const plantilla of Object.values(PLANTILLAS)) {
    const respuesta = await fetch(
      `https://graph.facebook.com/${VERSION}/${cuenta}/message_templates`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(cuerpoDeLaPlantilla(plantilla, url)),
      },
    );
    const cuerpo = (await respuesta.json()) as {
      status?: string;
      error?: { error_user_msg?: string; message?: string };
    };
    const resultado = respuesta.ok
      ? `en revisión (${cuerpo.status ?? 'sin estado'})`
      : (cuerpo.error?.error_user_msg ?? cuerpo.error?.message);
    console.log(`${plantilla.nombre}: ${resultado}`);
  }
}

crearPlantillas().catch((error: unknown) => {
  console.error(
    error instanceof Error
      ? error.message
      : 'No se pudieron crear las plantillas.',
  );
  process.exitCode = 1;
});
