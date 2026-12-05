"use client";

import { useMemo } from "react";
import type { CanchaDelClub } from "@/compartido/club/servicios/club";
import { usePaginaActiva } from "@/compartido/formulario/use-pagina-activa";
import { direccionDeLaEleccion } from "@/compartido/sitio/direccion-de-reservar";
import type { TipoDelMapa } from "../../servicios/disponibilidad";
import { estadosALaHora } from "../../utilidades/plano-del-local";
import { usePartido } from "../partido/contexto-del-partido";
import type { Detalles } from "./cancha-del-plano";
import { EscenaDelLocal } from "./escena-del-local";
import { LeyendaDelPlano } from "./leyenda-del-plano";

/** Mientras llegan los turnos, el plano usa las canchas que trajo la página: ocupa su lugar desde el principio. */
function tiposSinTurnos(canchas: CanchaDelClub[]): TipoDelMapa[] {
  return (["FUTBOL_5", "FUTBOL_7"] as const)
    .map((tipo) => ({ tipo, estado: "SIN_TARIFA" as const, canchas: canchas.filter((c) => c.tipo === tipo).map(({ id, nombre, tieneIluminacion }) => ({ id, nombre, tieneIluminacion })) }))
    .filter((t) => t.canchas.length > 0);
}

/**
 * El local visto desde arriba a la hora elegida, con la leyenda de lo que hay. De día con sol y de
 * noche bajo los reflectores. El orden de las canchas es por nombre, no el del local real.
 */
export function PlanoDelLocal({ canchas }: { canchas: CanchaDelClub[] }) {
  const partido = usePartido();
  // Los turnos llegan en el navegador: hasta hidratarse se dibuja lo mismo que el servidor, las canchas sin estado.
  const activa = usePaginaActiva();
  const { mapa, tipo, hora } = activa ? partido : { mapa: undefined, tipo: undefined, hora: undefined };
  const tipos = useMemo(() => (mapa ? mapa.tipos.filter((t) => t.canchas.length > 0) : tiposSinTurnos(canchas)), [mapa, canchas]);
  const elegido = tipo?.tipo ?? tipos[0]?.tipo;
  const estados = useMemo(() => (elegido ? estadosALaHora(tipos, elegido, hora?.desde) : new Map()), [tipos, elegido, hora?.desde]);
  if (!elegido) return mapa || canchas.length === 0 ? <p className="text-tiza/80">Pronto publicaremos nuestras canchas.</p> : null;
  const detalles: Detalles = Object.fromEntries(canchas.map((c) => [c.id, c.caracteristicas]));
  const enlaces = new Map<number, string>();
  if (mapa && hora) for (const [id, estado] of estados) if (estado === "DISPONIBLE") enlaces.set(id, direccionDeLaEleccion({ fecha: mapa.fecha, tipo: elegido, desde: hora.desde, canchaId: id }));
  const delElegido = tipos.find((t) => t.tipo === elegido)?.canchas.map((c) => estados.get(c.id) ?? "SIN_HORA") ?? [];
  return (
    <div className="plano-del-local">
      <EscenaDelLocal tipos={tipos} elegido={elegido} estados={estados} noche={Boolean(hora && hora.franja !== "DIA")} detalles={detalles} desde={hora?.desde} enlaces={enlaces} />
      <LeyendaDelPlano estados={delElegido} />
    </div>
  );
}
