import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { destinoDeSesion } from "./destino-de-sesion";
import { IrAlDestinoConElTurno } from "./ir-al-destino-con-el-turno";
import { consultarSesionEnServidor } from "./sesion.servidor";
import { destinoConTurno, leerTurnoElegido } from "./turno-elegido";

type Valor = string | string[] | undefined;

/** Parámetros de la dirección que pueden traer el turno elegido en el mapa. */
export type ParametrosConTurno = Promise<{ cancha?: Valor; fecha?: Valor; desde?: Valor; turnos?: Valor }>;

/** Lleva a su panel, o al turno que eligió, a quien ya tiene una sesión abierta. No muestra nada. */
export async function RedirigirSiHaySesion({ parametros }: { parametros: ParametrosConTurno }) {
  const sesion = await consultarSesionEnServidor((await cookies()).toString());
  if (!sesion) return null;
  const { cancha, fecha, desde, turnos } = await parametros;
  const enTexto = (valor: unknown) => (typeof valor === "string" ? valor : "");
  const turno = leerTurnoElegido(new URLSearchParams({ cancha: enTexto(cancha), fecha: enTexto(fecha), desde: enTexto(desde), turnos: enTexto(turnos) }));
  redirect(destinoConTurno(destinoDeSesion(sesion), turno));
}

/**
 * Como `RedirigirSiHaySesion`, para la ventana sobre la página: si la página leyera la búsqueda de
 * la dirección, Next predeciría la ventana con otra búsqueda, pediría todo dos veces y, con dos
 * cambios seguidos, recargaría la página entera. El turno se lee en el navegador.
 */
export async function RedirigirSiHaySesionDesdeLaVentana() {
  const sesion = await consultarSesionEnServidor((await cookies()).toString());
  return sesion ? <IrAlDestinoConElTurno destino={destinoDeSesion(sesion)} /> : null;
}
