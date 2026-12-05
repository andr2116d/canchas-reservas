"use client";

import { type ReactNode, useMemo } from "react";
import type { CanchaDelClub } from "@/compartido/club/servicios/club";
import { usePaginaActiva } from "@/compartido/formulario/use-pagina-activa";
import { direccionDeLaEleccion } from "@/compartido/sitio/direccion-de-reservar";
import { enSoles } from "@/compartido/ui/textos-del-local";
import type { TipoDelMapa } from "../../servicios/disponibilidad";
import { estadosALaHora, momentoDeLaHora } from "../../utilidades/plano-del-local";
import { usePartido } from "../partido/contexto-del-partido";
import type { Detalles } from "./cancha-del-plano";
import { EscenaDelLocal } from "./escena-del-local";
import { SelectorDeTamano } from "./selector-de-tamano";
import { TarjetaDeLaCancha } from "./tarjeta-de-la-cancha";
import { TiempoDelPlano } from "./tiempo-del-plano";

/** Mientras llegan los turnos, el plano usa las canchas que trajo la página: ocupa su lugar desde el principio. */
function tiposSinTurnos(canchas: CanchaDelClub[]): TipoDelMapa[] {
  return (["FUTBOL_5", "FUTBOL_7"] as const)
    .map((tipo) => ({ tipo, estado: "SIN_TARIFA" as const, canchas: canchas.filter((c) => c.tipo === tipo).map(({ id, nombre, tieneIluminacion }) => ({ id, nombre, tieneIluminacion })) }))
    .filter((t) => t.canchas.length > 0);
}

/** Lo que se ve de la elección compartida; hasta hidratarse, nada, igual que en el servidor. */
function useVistaDelPartido(canchas: CanchaDelClub[]) {
  const partido = usePartido();
  const activa = usePaginaActiva();
  const { mapa, tipo, hora, elegida } = activa ? partido : { mapa: undefined, tipo: undefined, hora: undefined, elegida: undefined };
  const tipos = useMemo(() => (mapa ? mapa.tipos.filter((t) => t.canchas.length > 0) : tiposSinTurnos(canchas)), [mapa, canchas]);
  const elegido = tipo?.tipo ?? tipos[0]?.tipo;
  const estados = useMemo(() => (elegido ? estadosALaHora(tipos, elegido, hora?.desde) : new Map()), [tipos, elegido, hora?.desde]);
  const enlaces = new Map<number, string>();
  if (mapa && hora) for (const [id, estado] of estados) if (estado === "DISPONIBLE") enlaces.set(id, direccionDeLaEleccion({ fecha: mapa.fecha, tipo: elegido, desde: hora.desde, canchaId: id }));
  const momento = momentoDeLaHora(hora, tipo?.estado === "CON_TURNOS" ? tipo.inicioDeLaNoche : undefined);
  return { activa, mapa, tipos, elegido, hora, estados, enlaces, momento, elegida: elegida && hora ? { id: elegida.id, precio: enSoles(hora.precio) } : undefined };
}

interface PlanoDelLocalProps {
  canchas: CanchaDelClub[];
  /** El título de la sección: va sobre la maqueta, donde el otro tamaño se apaga. */
  encabezado: ReactNode;
}

/**
 * El local como una maqueta a la hora elegida: de día con sol, al atardecer y de noche bajo los
 * reflectores. Debajo, la hora y la cancha que se ofrece. El orden es por nombre, no el del local real.
 */
export function PlanoDelLocal({ canchas, encabezado }: PlanoDelLocalProps) {
  const vista = useVistaDelPartido(canchas);
  const { elegido, tipos, estados, hora } = vista;
  if (!elegido) return <div className="envoltura-del-sitio flex flex-col gap-6">{encabezado}{(vista.mapa || canchas.length === 0) && <p className="text-tiza/80">Pronto publicaremos nuestras canchas.</p>}</div>;
  const detalles: Detalles = Object.fromEntries(canchas.map((c) => [c.id, c.caracteristicas]));
  const delElegido = tipos.find((t) => t.tipo === elegido)?.canchas.map((c) => estados.get(c.id) ?? "SIN_HORA") ?? [];
  const arriba = (
    <>
      <div className="maqueta__encabezado">{encabezado}</div>
      <SelectorDeTamano tipos={tipos} elegido={elegido} desde={hora?.desde} />
    </>
  );
  // Hasta hidratarse, el tablero solo guarda su lugar: la elección llega en el navegador.
  const abajo = (
    <div className="tablero-del-plano">
      {vista.activa && (
        <>
          <TiempoDelPlano momento={vista.momento} estados={delElegido} />
          <TarjetaDeLaCancha detalles={detalles} />
        </>
      )}
    </div>
  );
  return <EscenaDelLocal tipos={tipos} elegido={elegido} estados={estados} momento={vista.momento} detalles={detalles} desde={hora?.desde} enlaces={vista.enlaces} elegida={vista.elegida} arriba={arriba} abajo={abajo} />;
}
