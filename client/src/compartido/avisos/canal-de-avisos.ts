import { io, type Socket } from "socket.io-client";

const RUTA = "/api/tiempo-real";

/** Lo que el server anuncia a la persona: avisos nuevos o un cambio en sus reservas. */
export type EventoDeLaPersona = "avisos" | "reservas";
const EVENTOS: EventoDeLaPersona[] = ["avisos", "reservas"];

const oyentes = new Map<EventoDeLaPersona, Set<() => void>>(EVENTOS.map((evento) => [evento, new Set()]));
let canal: Socket | undefined;

const avisar = (evento: EventoDeLaPersona) => oyentes.get(evento)?.forEach((oyente) => oyente());
const nadieEscucha = () => [...oyentes.values()].every((delEvento) => delEvento.size === 0);

function abrir(): Socket {
  // Sin barra final: así la ruta coincide con el rewrite de /api en Next. La cookie de sesión va sola.
  const nuevo = io("/avisos", { path: RUTA, addTrailingSlash: false });
  for (const evento of EVENTOS) nuevo.on(evento, () => avisar(evento));
  // Al conectarse (la primera vez y al volver) se pide de nuevo: algo pudo llegar mientras
  // el canal aún no estaba abierto.
  nuevo.on("connect", () => EVENTOS.forEach(avisar));
  return nuevo;
}

/**
 * Escucha un evento de la persona con sesión. Todas las piezas de la pantalla comparten un solo
 * canal, que se cierra cuando nadie lo escucha. Devuelve cómo dejar de escuchar.
 */
export function escucharAvisos(alLlegar: () => void, evento: EventoDeLaPersona = "avisos"): () => void {
  oyentes.get(evento)?.add(alLlegar);
  canal ??= abrir();
  return () => {
    oyentes.get(evento)?.delete(alLlegar);
    if (nadieEscucha()) {
      canal?.close();
      canal = undefined;
    }
  };
}
