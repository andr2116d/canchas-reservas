// Responde como APIs Perú (`GET /api/v1/dni/:numero?token=`) para las pruebas, sin salir a
// internet: un DNI que empieza con 7 es de Valeria León Paredes; los demás no se encuentran.
import { createServer } from "node:http";

const PUERTO = Number(process.env.PUERTO_APISPERU ?? 3102);
const TOKEN = process.env.APISPERU_TOKEN ?? "token-e2e";

function responder(url) {
  if (url.pathname === "/salud") return [200, { listo: true }];
  const dni = /^\/api\/v1\/dni\/(\d{8})$/.exec(url.pathname)?.[1];
  if (!dni) return [404, { message: "No existe." }];
  if (url.searchParams.get("token") !== TOKEN) return [401, { message: "Token inválido." }];
  if (!dni.startsWith("7")) return [200, { success: false, message: "No se encontraron resultados." }];
  return [200, { dni, nombres: "VALERIA", apellidoPaterno: "LEON", apellidoMaterno: "PAREDES", codVerifica: "1" }];
}

createServer((pedido, respuesta) => {
  const [estado, cuerpo] = responder(new URL(pedido.url ?? "/", "http://localhost"));
  respuesta.writeHead(estado, { "Content-Type": "application/json" });
  respuesta.end(JSON.stringify(cuerpo));
}).listen(PUERTO);
