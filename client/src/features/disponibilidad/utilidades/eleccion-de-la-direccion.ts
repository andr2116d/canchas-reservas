import { TIPOS_DE_CANCHA, type TipoDeCancha } from "@/compartido/canchas/tipo-de-cancha";
import { leerCantidadDeTurnos } from "@/compartido/sesion/turno-elegido";
import type { EleccionInicial } from "../hooks/use-eleccion-del-turno";

// Los mismos topes que la API: fechas AAAA-MM-DD, horas HH:MM, ids `integer` y 1 a 24 turnos.
const MAXIMO_ID = 2_147_483_647;
const ES_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const ES_HORA = /^\d{2}:\d{2}$/;
const ES_ID = /^\d{1,10}$/;

const esTipo = (valor: string): valor is TipoDeCancha => (TIPOS_DE_CANCHA as string[]).includes(valor);

/** Lo elegido que trae la dirección; cada valor con otra forma se ignora sin descartar los demás. */
export function leerEleccionDeLaDireccion(parametros: URLSearchParams): EleccionInicial {
  const [fecha, tipo, desde, cancha] = ["fecha", "tipo", "desde", "cancha"].map((clave) => parametros.get(clave) ?? "");
  const canchaId = ES_ID.test(cancha) ? Number(cancha) : 0;
  const turnos = leerCantidadDeTurnos(parametros.get("turnos"));
  return {
    ...(ES_FECHA.test(fecha) && { fecha }),
    ...(esTipo(tipo) && { tipo }),
    ...(ES_HORA.test(desde) && { desde }),
    ...(canchaId >= 1 && canchaId <= MAXIMO_ID && { canchaId }),
    ...(turnos && { turnos }),
  };
}
