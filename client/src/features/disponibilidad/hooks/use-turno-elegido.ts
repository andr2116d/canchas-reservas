"use client";

import { useState } from "react";
import type { TipoDeCancha } from "@/compartido/canchas/tipo-de-cancha";
import type { CanchaDelMapa, MapaDelDia, TurnoDelMapa, TurnoElegido } from "../servicios/disponibilidad";
import type { TurnoParaMostrar } from "../componentes/tu-turno";
import { bloqueLibreDeLaCancha, maximoLibreDeLaCancha } from "../utilidades/turnos-seguidos";

const YA_NO_ESTA_LIBRE = "El turno que elegiste ya no está libre. Elige otro.";

interface SeleccionEnMapa extends TurnoElegido {
  turnos: number;
}

interface ResultadoDeBusqueda {
  elegido?: TurnoParaMostrar;
  horas: string[];
  maximo: number;
  primeraOcupada?: string;
}

/** Busca el bloque en el mapa; si la primera hora sigue libre pero se recortó el tramo, indica cuál se ocupó. */
function buscar(mapa: MapaDelDia | undefined, seleccion: SeleccionEnMapa | undefined): ResultadoDeBusqueda {
  if (!mapa || !seleccion) return { horas: [], maximo: 0 };
  const tipo = mapa.tipos.find((t) => t.tipo === seleccion.tipo);
  if (tipo?.estado !== "CON_TURNOS") return { horas: [], maximo: 0 };
  const maximo = maximoLibreDeLaCancha(tipo, seleccion.desde, seleccion.canchaId);
  if (maximo === 0) return { horas: [], maximo: 0 };
  const cantidad = Math.min(seleccion.turnos, maximo);
  const bloque = bloqueLibreDeLaCancha(tipo, {
    desde: seleccion.desde,
    canchaId: seleccion.canchaId,
    cantidad,
    porcentajeDeAdelanto: mapa.adelanto,
  });
  if (!bloque) return { horas: [], maximo: 0 };
  const inicio = tipo.turnos.findIndex((t) => t.desde === seleccion.desde);
  const primeraOcupada = cantidad < seleccion.turnos ? tipo.turnos[inicio + maximo]?.desde : undefined;
  return {
    elegido: { tipo: seleccion.tipo, turno: bloque.turno, cancha: bloque.cancha },
    horas: bloque.horas,
    maximo,
    primeraOcupada,
  };
}

function avisoDeRecorte(horaOcupada: string | undefined, cantidad: number, desde: string, hasta: string): string {
  const cuantas = cantidad === 1 ? "1 turno" : `${cantidad} turnos`;
  const cual = horaOcupada ? `El turno de las ${horaOcupada} ya no está libre.` : "Alguno de los turnos ya no está libre.";
  return `${cual} Quedaron ${cuantas} (${desde}–${hasta}).`;
}

/**
 * El turno (o bloque seguido) elegido en el mapa. Si se ocupa una hora posterior recorta al tramo
 * libre y avisa; si se ocupa la primera, lo quita y avisa.
 */
export function useTurnoElegido(mapa: MapaDelDia | undefined) {
  const [seleccion, setSeleccion] = useState<SeleccionEnMapa>();
  const [aviso, setAviso] = useState<string>();
  const { elegido, horas, maximo, primeraOcupada } = buscar(mapa, seleccion);

  if (seleccion && !elegido) {
    setSeleccion(undefined);
    setAviso(YA_NO_ESTA_LIBRE);
  } else if (seleccion && elegido && maximo < seleccion.turnos) {
    setSeleccion({ ...seleccion, turnos: maximo });
    setAviso(avisoDeRecorte(primeraOcupada, maximo, elegido.turno.desde, elegido.turno.hasta));
  }

  return {
    elegido,
    horas,
    maximoDeTurnos: maximo,
    turnosElegidos: seleccion?.turnos ?? 1,
    aviso,
    elegir(tipo: TipoDeCancha, turno: TurnoDelMapa, cancha: CanchaDelMapa) {
      setAviso(undefined);
      setSeleccion({ tipo, desde: turno.desde, canchaId: cancha.id, turnos: 1 });
    },
    elegirTurnos(cantidad: number) {
      if (!seleccion || maximo < 1) return;
      const acotados = Math.min(maximo, Math.max(1, cantidad));
      setAviso(undefined);
      setSeleccion({ ...seleccion, turnos: acotados });
    },
    quitar() {
      setAviso(undefined);
      setSeleccion(undefined);
    },
  };
}
