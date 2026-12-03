import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { destinoDeSesion } from "./destino-de-sesion";
import { consultarSesionEnServidor } from "./sesion.servidor";
import { destinoConTurno, leerTurnoElegido } from "./turno-elegido";

type Valor = string | string[] | undefined;

/** Parámetros de la dirección que pueden traer el turno elegido en el mapa. */
export type ParametrosConTurno = Promise<{ cancha?: Valor; fecha?: Valor; desde?: Valor }>;

/** Lleva a su panel, o al turno que eligió, a quien ya tiene una sesión abierta. No muestra nada. */
export async function RedirigirSiHaySesion({ parametros }: { parametros: ParametrosConTurno }) {
  const sesion = await consultarSesionEnServidor((await cookies()).toString());
  if (!sesion) return null;
  const { cancha, fecha, desde } = await parametros;
  const enTexto = (valor: unknown) => (typeof valor === "string" ? valor : "");
  const turno = leerTurnoElegido(new URLSearchParams({ cancha: enTexto(cancha), fecha: enTexto(fecha), desde: enTexto(desde) }));
  redirect(destinoConTurno(destinoDeSesion(sesion), turno));
}
