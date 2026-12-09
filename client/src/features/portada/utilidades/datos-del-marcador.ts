import { NOMBRE_DEL_TIPO } from "@/compartido/canchas/tipo-de-cancha";
import type { ClubPublico } from "@/compartido/club/servicios/club";

/** Un dato del local como en un marcador: la cifra grande, qué es y adónde lleva para saber más. */
export interface DatoDelMarcador {
  cifra: string;
  titulo: string;
  detalle: string;
  enlace: string;
}

/** «S/ 60» si el monto es entero; «S/ 59.90» si tiene céntimos. */
const enSolesCorto = (monto: string) => `S/ ${monto.replace(/\.00$/, "")}`;

/** El turno completo más barato del local, con su tipo, su franja y el adelanto que calculó el server. */
function turnoMasBarato({ tarifas }: ClubPublico) {
  const turnos = tarifas.flatMap((t) => [
    { tipo: t.tipo, franja: "de día", precio: t.precioDia, adelanto: t.adelantoDia },
    { tipo: t.tipo, franja: "de noche", precio: t.precioNoche, adelanto: t.adelantoNoche },
  ]);
  return turnos.reduce<(typeof turnos)[number] | undefined>((a, b) => (!a || Number(b.precio) < Number(a.precio) ? b : a), undefined);
}

function canchas({ canchas: todas }: ClubPublico): DatoDelMarcador | undefined {
  if (todas.length === 0) return undefined;
  const porTipo = (["FUTBOL_5", "FUTBOL_7"] as const)
    .map((tipo) => ({ tipo, cuantas: todas.filter((c) => c.tipo === tipo).length }))
    .filter(({ cuantas }) => cuantas > 0);
  const nombre = (tipo: keyof typeof NOMBRE_DEL_TIPO) => `de ${NOMBRE_DEL_TIPO[tipo].toLowerCase()}`;
  const detalle = porTipo.length === 1 ? nombre(porTipo[0].tipo) : porTipo.map(({ tipo, cuantas }) => `${cuantas} ${nombre(tipo)}`).join(" y ");
  return { cifra: String(todas.length), titulo: todas.length === 1 ? "cancha" : "canchas", detalle, enlace: "/canchas" };
}

function precio(club: ClubPublico): DatoDelMarcador | undefined {
  const turno = turnoMasBarato(club);
  if (!turno) return undefined;
  return { cifra: enSolesCorto(turno.precio), titulo: "el turno más barato", detalle: `${NOMBRE_DEL_TIPO[turno.tipo]} ${turno.franja}, con IGV incluido.`, enlace: "/precios" };
}

function adelanto(club: ClubPublico): DatoDelMarcador | undefined {
  const turno = turnoMasBarato(club);
  if (!club.adelanto || !turno?.adelanto) return undefined;
  return { cifra: enSolesCorto(turno.adelanto), titulo: "para separarlo", detalle: `El ${club.adelanto} % del turno. El resto, en el local.`, enlace: "/precios" };
}

/** El rango con más anticipación es el que más devuelve: la regla no deja que uno con menos devuelva más. */
function cancelacion({ cancelacion: rangos }: ClubPublico): DatoDelMarcador | undefined {
  if (!rangos || rangos.length === 0) return undefined;
  const mejor = rangos.reduce((a, b) => (b.desdeHoras > a.desdeHoras ? b : a));
  const enlace = "/legal/cancelaciones";
  if (mejor.desdeHoras === 0) return { cifra: `${mejor.porcentaje} %`, titulo: "del adelanto", detalle: "vuelve si cancelas antes de que empiece el turno.", enlace };
  return { cifra: `${mejor.desdeHoras} h`, titulo: "de anticipación", detalle: `para cancelar y recuperar el ${mejor.porcentaje} % del adelanto.`, enlace };
}

/** Los datos del marcador de la portada; lo que administración no guardó no aparece. */
export function datosDelMarcador(club: ClubPublico): DatoDelMarcador[] {
  return [canchas(club), precio(club), adelanto(club), cancelacion(club)].filter((dato): dato is DatoDelMarcador => dato !== undefined);
}
