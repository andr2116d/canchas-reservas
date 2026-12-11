// Responde como APIs Perú (`GET /api/v1/dni/:numero` y `/ruc/:numero`) para las pruebas, sin
// salir a internet: un DNI que empieza con 7 es de Valeria León Paredes; los RUC conocidos dan
// empresas activas o de baja, y los demás no se encuentran.
import { createServer } from "node:http";

const PUERTO = Number(process.env.PUERTO_APISPERU ?? 3102);
const TOKEN = process.env.APISPERU_TOKEN ?? "token-e2e";

const EMPRESAS = {
  "20131312955": {
    ruc: "20131312955",
    razonSocial: "DEPORTES DEL NORTE S.A.C.",
    estado: "ACTIVO",
    condicion: "HABIDO",
    direccion: "AV. LARCO 450, TRUJILLO",
  },
  "20100066603": {
    ruc: "20100066603",
    razonSocial: "EMPRESA DE PRUEBA S.A.C.",
    estado: "ACTIVO",
    condicion: "HABIDO",
    direccion: "JR. PIZARRO 123, TRUJILLO",
  },
  "10609940463": {
    ruc: "10609940463",
    razonSocial: "VARGAS VILLANUEVA JOHEL ANDREE",
    estado: "ACTIVO",
    condicion: "HABIDO",
    direccion: null,
  },
  "20100047218": {
    ruc: "20100047218",
    razonSocial: "EMPRESA CERRADA S.A.C.",
    estado: "BAJA DEFINITIVA",
    condicion: "NO HABIDO",
    direccion: "JR. INDEPENDENCIA 500",
  },
};

function responder(url) {
  if (url.pathname === "/salud") return [200, { listo: true }];
  const dni = /^\/api\/v1\/dni\/(\d{8})$/.exec(url.pathname)?.[1];
  if (dni) {
    if (url.searchParams.get("token") !== TOKEN) return [401, { message: "Token inválido." }];
    if (!dni.startsWith("7")) return [200, { success: false, message: "No se encontraron resultados." }];
    return [200, { dni, nombres: "VALERIA", apellidoPaterno: "LEON", apellidoMaterno: "PAREDES", codVerifica: "1" }];
  }
  const ruc = /^\/api\/v1\/ruc\/(\d{11})$/.exec(url.pathname)?.[1];
  if (ruc) {
    if (url.searchParams.get("token") !== TOKEN) return [401, { message: "Token inválido." }];
    const empresa = EMPRESAS[ruc];
    if (!empresa) return [200, { success: false, message: "No se encontraron resultados." }];
    return [200, empresa];
  }
  return [404, { message: "No existe." }];
}

createServer((pedido, respuesta) => {
  const [estado, cuerpo] = responder(new URL(pedido.url ?? "/", "http://localhost"));
  respuesta.writeHead(estado, { "Content-Type": "application/json" });
  respuesta.end(JSON.stringify(cuerpo));
}).listen(PUERTO);
