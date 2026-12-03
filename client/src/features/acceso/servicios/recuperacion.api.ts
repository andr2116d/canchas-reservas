import { enviarJson } from "@/compartido/api/enviar-json";

export type ResultadoDelPedido = { tipo: "recibido"; mensaje: string } | { tipo: "error"; mensaje: string };

/** Pide el enlace para cambiar la contraseña. La respuesta es la misma exista o no la cuenta. */
export async function pedirRecuperacion(correo: string): Promise<ResultadoDelPedido> {
  const respuesta = await enviarJson<{ mensaje: string }>("/api/recuperaciones/pedido", "POST", { correo });
  if (respuesta.tipo === "aceptado") return { tipo: "recibido", mensaje: respuesta.cuerpo.mensaje };
  if (respuesta.tipo === "rechazado") return { tipo: "error", mensaje: respuesta.errores.correo ?? respuesta.mensaje };
  return { tipo: "error", mensaje: respuesta.mensaje };
}

export type ResultadoDelCambio =
  | { tipo: "cambiada" }
  | { tipo: "enlace-invalido"; mensaje: string }
  | { tipo: "datos-rechazados"; errores: Partial<Record<string, string>> }
  | { tipo: "error"; mensaje: string };

/** Cambia la contraseña con el código del enlace; el código se envía en el cuerpo, nunca en la dirección. */
export async function cambiarConEnlace(codigo: string, contrasena: string): Promise<ResultadoDelCambio> {
  const respuesta = await enviarJson("/api/recuperaciones/cambio", "POST", { codigo, contrasena });
  if (respuesta.tipo === "aceptado") return { tipo: "cambiada" };
  if (respuesta.tipo === "sin-conexion") return { tipo: "error", mensaje: respuesta.mensaje };
  const { errores } = respuesta;
  const enlace = errores.enlace ?? errores.codigo;
  if (enlace) return { tipo: "enlace-invalido", mensaje: enlace };
  if (errores.contrasena) return { tipo: "datos-rechazados", errores };
  return { tipo: "error", mensaje: respuesta.mensaje };
}
