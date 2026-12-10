"use client";

import { type ReactNode, type RefObject, useMemo, useRef, useState } from "react";
import type { TipoDeCancha } from "@/compartido/canchas/tipo-de-cancha";
import type { CanchaDelClub } from "@/compartido/club/servicios/club";
import { usePaginaActiva } from "@/compartido/formulario/use-pagina-activa";
import { sinMovimiento } from "../../utilidades/sin-movimiento";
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
  const momento = momentoDeLaHora(hora, tipo?.estado === "CON_TURNOS" ? tipo.inicioDeLaNoche : undefined);
  return { activa, mapa, tipos, elegido, hora, estados, momento, sugerida: elegida?.id };
}


/** Acerca la tarjeta si quedó fuera de la vista, como en el celular, donde va debajo de la maqueta. */
function acercarLaTarjeta(tablero: RefObject<HTMLDivElement | null>) {
  requestAnimationFrame(() => {
    const tarjeta = tablero.current?.querySelector(".tarjeta-de-la-cancha");
    if (typeof tarjeta?.scrollIntoView === "function") tarjeta.scrollIntoView({ block: "nearest", behavior: sinMovimiento() ? "auto" : "smooth" });
  });
}

/**
 * La cancha de la tarjeta: la que se tocó, aunque no esté libre, o la que sugiere el panel. Tocar una
 * del otro tamaño cambia de tamaño. La tocada se queda al mover la hora, para ver cómo cambia.
 */
function useCanchaDeLaTarjeta(tipos: TipoDelMapa[], elegido: TipoDeCancha | undefined, sugerida: number | undefined, tablero: RefObject<HTMLDivElement | null>) {
  const { elegirTipo } = usePartido();
  const [tocada, setTocada] = useState<number>();
  const vigente = tipos.find((t) => t.tipo === elegido)?.canchas.some((c) => c.id === tocada) ? tocada : undefined;
  const tocar = (id: number) => {
    const suTipo = tipos.find((t) => t.canchas.some((c) => c.id === id))?.tipo;
    if (suTipo && suTipo !== elegido) elegirTipo(suTipo);
    setTocada(id);
    acercarLaTarjeta(tablero);
  };
  return { id: vigente ?? sugerida, esSugerida: vigente === undefined, tocar };
}

interface PlanoDelLocalProps {
  canchas: CanchaDelClub[];
  conSesionDeJugador: boolean;
  /** El título de la sección: va sobre la maqueta, donde el otro tamaño se apaga. */
  encabezado: ReactNode;
}

/**
 * El local como una maqueta a la hora elegida: de día con sol, al atardecer y de noche bajo los
 * reflectores. Debajo, la hora y la cancha que se ofrece. El orden es por nombre, no el del local real.
 */
export function PlanoDelLocal({ canchas, conSesionDeJugador, encabezado }: PlanoDelLocalProps) {
  const vista = useVistaDelPartido(canchas);
  const { elegido, tipos, estados, hora } = vista;
  const tablero = useRef<HTMLDivElement>(null);
  const tarjeta = useCanchaDeLaTarjeta(tipos, elegido, vista.sugerida, tablero);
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
    <div ref={tablero} className="tablero-del-plano">
      {vista.activa && (
        <>
          <TiempoDelPlano momento={vista.momento} estados={delElegido} />
          <TarjetaDeLaCancha detalles={detalles} canchaId={tarjeta.id} esSugerida={tarjeta.esSugerida} conSesionDeJugador={conSesionDeJugador} />
        </>
      )}
    </div>
  );
  const libre = tarjeta.id !== undefined && estados.get(tarjeta.id) === "DISPONIBLE";
  const elegida = tarjeta.id === undefined ? undefined : { id: tarjeta.id, precio: libre && hora ? enSoles(hora.precio) : undefined };
  return <EscenaDelLocal tipos={tipos} elegido={elegido} estados={estados} momento={vista.momento} detalles={detalles} desde={hora?.desde} elegida={elegida} alTocar={tarjeta.tocar} arriba={arriba} abajo={abajo} />;
}
