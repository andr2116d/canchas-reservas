import { enviarJson } from "@/compartido/api/enviar-json";

/** Lo que se sabe de un DNI para llenar el registro. */
export type ResultadoDeLaConsulta =
  | { tipo: "encontrado"; nombres: string; apellidos: string }
  | { tipo: "no-encontrado" }
  | { tipo: "no-disponible" }
  | { tipo: "con-cuenta" };

const SIN_NOMBRES = new Set(["no-encontrado", "no-disponible", "con-cuenta"]);

function esResultado(cuerpo: unknown): cuerpo is ResultadoDeLaConsulta {
  if (!cuerpo || typeof cuerpo !== "object") return false;
  const { tipo, nombres, apellidos } = cuerpo as Record<string, unknown>;
  if (tipo === "encontrado") return typeof nombres === "string" && typeof apellidos === "string";
  return typeof tipo === "string" && SIN_NOMBRES.has(tipo);
}

/**
 * Busca los nombres de un DNI con la solución del desafío anti-bots. Cualquier falla responde
 * `no-disponible`: los nombres se escriben a mano y el registro sigue.
 */
export async function consultarDni(dni: string, desafio: string | undefined): Promise<ResultadoDeLaConsulta> {
  const respuesta = await enviarJson<unknown>("/api/consultas-de-dni", "POST", { dni, desafio });
  if (respuesta.tipo === "aceptado" && esResultado(respuesta.cuerpo)) return respuesta.cuerpo;
  return { tipo: "no-disponible" };
}
