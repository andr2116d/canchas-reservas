import { PLANTILLAS } from '../modulos/mensajes-al-jugador/dominio/plantillas-de-whatsapp';
import {
  cuerpoDeLaPlantilla,
  leerUrlDeLosBotones,
  type PlantillaExistente,
  queHacerConLaPlantilla,
} from '../modulos/mensajes-al-jugador/infraestructura/whatsapp/plantillas-en-meta';

const GRAPH = `https://graph.facebook.com/${process.env.WHATSAPP_VERSION?.trim() || 'v27.0'}`;

interface RespuestaDeMeta {
  status?: string;
  success?: boolean;
  data?: (PlantillaExistente & { name: string; rejected_reason?: string })[];
  error?: { error_user_msg?: string; message?: string };
}

async function pedir(
  ruta: string,
  token: string,
  cuerpo?: object,
): Promise<RespuestaDeMeta> {
  const respuesta = await fetch(`${GRAPH}/${ruta}`, {
    method: cuerpo ? 'POST' : 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  const json = (await respuesta.json()) as RespuestaDeMeta;
  if (!respuesta.ok)
    throw new Error(
      json.error?.error_user_msg ??
        json.error?.message ??
        `Meta respondió ${respuesta.status}.`,
    );
  return json;
}

/**
 * Deja las plantillas de La Previa en revisión de Meta y muestra el estado de cada una:
 * `npm run whatsapp:plantillas -w server -- https://laprevia.andr2116d.online`. Crea las que faltan y
 * reenvía las rechazadas con el texto actual. Lee la cuenta y el token de server/.env.
 */
async function revisarPlantillas(): Promise<void> {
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
  const { data = [] } = await pedir(
    `${cuenta}/message_templates?fields=id,name,status,rejected_reason&limit=100`,
    token,
  );
  for (const plantilla of Object.values(PLANTILLAS)) {
    const existente = data.find(({ name }) => name === plantilla.nombre);
    const cuerpo = cuerpoDeLaPlantilla(plantilla, url);
    const accion = queHacerConLaPlantilla(existente);
    try {
      if (accion === 'CREAR')
        await pedir(`${cuenta}/message_templates`, token, cuerpo);
      if (accion === 'EDITAR')
        await pedir(existente!.id, token, {
          category: cuerpo.category,
          components: cuerpo.components,
        });
      const estado =
        accion === 'ESPERAR' ? existente!.status : 'enviada a revisión';
      console.log(
        `${plantilla.nombre}: ${estado}${accion === 'ESPERAR' && existente?.rejected_reason && existente.rejected_reason !== 'NONE' ? ` (${existente.rejected_reason})` : ''}`,
      );
    } catch (error) {
      console.log(
        `${plantilla.nombre}: ${error instanceof Error ? error.message : 'sin respuesta de Meta'}`,
      );
    }
  }
}

revisarPlantillas().catch((error: unknown) => {
  console.error(
    error instanceof Error
      ? error.message
      : 'No se pudieron revisar las plantillas.',
  );
  process.exitCode = 1;
});
