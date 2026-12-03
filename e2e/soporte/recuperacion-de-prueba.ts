import { createHash } from "node:crypto";
import { expect, type APIRequestContext } from "@playwright/test";
import { enLaBase } from "./base-de-pruebas";

export const MENSAJE_DEL_PEDIDO =
  "Si el correo está registrado, te enviamos un enlace para cambiar tu contraseña. Revisa también la carpeta de spam.";
export const ENLACE_INVALIDO = "Este enlace ya no sirve. Pide uno nuevo.";
export const AVISO_DE_CAMBIO = "Tu contraseña de La Previa cambió. Si no fuiste tú, escríbenos.";

const MAILPIT = "http://localhost:8025/api/v1";

export interface CorreoLeido {
  asunto: string;
  texto: string;
}

/** Los correos que recibió una dirección en Mailpit, el más reciente primero, esperando a que lleguen. */
export async function correosRecibidos(request: APIRequestContext, direccion: string, cantidad = 1): Promise<CorreoLeido[]> {
  let correos: CorreoLeido[] = [];
  await expect
    .poll(
      async () => {
        const busqueda = await request.get(`${MAILPIT}/search?query=${encodeURIComponent(`to:"${direccion}"`)}`);
        const { messages } = (await busqueda.json()) as { messages: { ID: string; Subject: string }[] };
        correos = await Promise.all(
          messages.map(async ({ ID, Subject }) => {
            const mensaje = (await (await request.get(`${MAILPIT}/message/${ID}`)).json()) as { Text: string };
            return { asunto: Subject, texto: mensaje.Text };
          }),
        );
        return correos.length;
      },
      { timeout: 15_000 },
    )
    .toBeGreaterThanOrEqual(cantidad);
  return correos;
}

/** Los enlaces de recuperación que recibió una dirección, el más reciente primero. */
export async function enlacesRecibidos(request: APIRequestContext, direccion: string, cantidad = 1): Promise<string[]> {
  let enlaces: string[] = [];
  await expect
    .poll(
      async () => {
        const correos = await correosRecibidos(request, direccion);
        enlaces = correos
          .filter((correo) => correo.asunto.startsWith("Cambia tu contraseña"))
          .map((correo) => /https?:\/\/\S+\/restablecer-contrasena#\S+/.exec(correo.texto)?.[0] ?? "")
          .filter(Boolean);
        return enlaces.length;
      },
      { timeout: 15_000 },
    )
    .toBeGreaterThanOrEqual(cantidad);
  return enlaces;
}

/** El código del enlace: lo que va después de «#». */
export const codigoDelEnlace = (enlace: string) => enlace.split("#")[1];

/** Hace que un enlace ya haya vencido, sin esperar 30 minutos. Solo toca ese enlace. */
export function vencerEnlace(codigo: string) {
  const hash = createHash("sha256").update(`recuperacion:${codigo}`, "utf8").digest("hex");
  return enLaBase((cliente) =>
    cliente.query(
      "UPDATE enlace_de_recuperacion SET creado_en = now() - interval '31 minutes', vence_en = now() - interval '1 minute' WHERE codigo_hash = $1",
      [hash],
    ),
  );
}
