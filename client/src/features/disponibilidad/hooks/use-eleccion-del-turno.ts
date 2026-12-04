"use client";

import { useState } from "react";
import type { TipoDeCancha } from "@/compartido/canchas/tipo-de-cancha";
import type { CanchaDelMapa, MapaDelDia, TipoDelMapa } from "../servicios/disponibilidad";
import { type HoraDelTipo, canchasALaHora, horasPorJugar, sugerirCancha, turnosEmpezados } from "../utilidades/turnos-por-hora";
import { useMapaDelDia } from "./use-mapa-del-dia";

/** Lo que puede traer la dirección; lo que no exista en el mapa se ignora. */
export interface EleccionInicial {
  fecha?: string;
  tipo?: TipoDeCancha;
  desde?: string;
  canchaId?: number;
}

interface Eleccion {
  tipo?: TipoDeCancha;
  desde?: string;
  canchaId?: number;
}

const libre = (tipo: TipoDelMapa | undefined, desde: string | undefined, canchaId: number | undefined) =>
  Boolean(tipo && desde && canchasALaHora(tipo, desde).some((c) => c.cancha.id === canchaId && c.estado === "DISPONIBLE"));

/** Lo que pide quien elige de una cancha, como que sea techada. */
export type CondicionDeLaCancha = (cancha: CanchaDelMapa) => boolean;

/** Lo que se ve con la elección hecha: el tipo, sus horas, la hora y la cancha que quedan. */
function derivar(mapa: MapaDelDia | undefined, eleccion: Eleccion, cumple?: CondicionDeLaCancha) {
  const tipo = mapa?.tipos.find((t) => t.tipo === eleccion.tipo) ?? mapa?.tipos[0];
  const horas = tipo && mapa ? horasPorJugar(tipo, mapa.ahora) : [];
  const hora: HoraDelTipo | undefined = horas.find((h) => h.desde === eleccion.desde) ?? horas.find((h) => h.libres > 0);
  const elegidaAMano = libre(tipo, hora?.desde, eleccion.canchaId);
  const canchas = tipo && hora ? canchasALaHora(tipo, hora.desde) : [];
  const elegida: CanchaDelMapa | undefined = elegidaAMano
    ? canchas.find((c) => c.cancha.id === eleccion.canchaId)?.cancha
    : tipo && hora && sugerirCancha(tipo, hora.desde, cumple);
  const empezados = tipo && mapa ? turnosEmpezados(tipo, mapa.ahora) : 0;
  return { tipo, horas, hora, canchas, elegida, elegidaAMano, esSugerida: Boolean(elegida) && !elegidaAMano, empezados };
}

/** Por qué cambió la cancha que se había elegido a mano. */
function avisoDeCanchaOcupada(nombre: string, hora: string, otra: CanchaDelMapa | undefined): string {
  if (otra) return `La ${nombre} se ocupó. Te dejamos la ${otra.nombre}.`;
  return `La ${nombre} se ocupó. A las ${hora} ya no quedan canchas libres.`;
}

/**
 * La elección de un turno, primero la hora y después la cancha, sobre el mapa del día en vivo.
 * Sin cancha elegida sugiere la primera libre; si la elegida se ocupa, sugiere otra y avisa.
 */
export function useEleccionDelTurno(inicial: EleccionInicial = {}, cumple?: CondicionDeLaCancha) {
  const { mapa, cargando, error, conexion, elegirFecha: pedirFecha } = useMapaDelDia(inicial.fecha);
  const [eleccion, setEleccion] = useState<Eleccion>({ tipo: inicial.tipo, desde: inicial.desde, canchaId: inicial.canchaId });
  const [aviso, setAviso] = useState<string>();
  const [elegidaAntes, setElegidaAntes] = useState<CanchaDelMapa>();
  const vista = derivar(mapa, eleccion, cumple);

  // Ajuste durante el render (patrón de React para derivar estado): la cancha elegida a mano dejó de estar libre.
  const nombreAntes = elegidaAntes?.nombre;
  if (mapa && eleccion.canchaId !== undefined && !vista.elegidaAMano) {
    if (nombreAntes && vista.hora) setAviso(avisoDeCanchaOcupada(nombreAntes, vista.hora.desde, vista.elegida));
    setEleccion({ ...eleccion, canchaId: undefined });
  }

  return {
    mapa, cargando, error, conexion, aviso, ...vista,
    elegirTipo(tipo: TipoDeCancha) {
      setAviso(undefined);
      setEleccion({ tipo });
    },
    elegirHora(desde: string) {
      setAviso(undefined);
      setEleccion({ ...eleccion, desde, canchaId: undefined });
    },
    elegirCancha(canchaId: number) {
      const cancha = vista.canchas.find((c) => c.cancha.id === canchaId && c.estado === "DISPONIBLE")?.cancha;
      if (!cancha) return;
      setAviso(undefined);
      setElegidaAntes(cancha);
      setEleccion({ ...eleccion, desde: vista.hora?.desde, canchaId });
    },
    elegirFecha(fecha: string) {
      setAviso(undefined);
      setEleccion({ tipo: eleccion.tipo });
      pedirFecha(fecha);
    },
  };
}
