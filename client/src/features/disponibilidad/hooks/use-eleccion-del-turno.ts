"use client";

import { useState } from "react";
import type { TipoDeCancha } from "@/compartido/canchas/tipo-de-cancha";
import type { CanchaDelMapa, MapaDelDia, TipoDelMapa } from "../servicios/disponibilidad";
import { turnosEmpezados } from "../utilidades/turnos-por-hora";
import {
  type BloqueDeHoras,
  bloquesPorJugar,
  canchasParaElBloque,
  maximoDeTurnosDesde,
  sugerirCanchaParaBloque,
} from "../utilidades/turnos-seguidos";
import { useMapaDelDia } from "./use-mapa-del-dia";

/** Lo que puede traer la dirección; lo que no exista en el mapa se ignora. */
export interface EleccionInicial {
  fecha?: string;
  tipo?: TipoDeCancha;
  desde?: string;
  canchaId?: number;
  turnos?: number;
}

interface Eleccion {
  tipo?: TipoDeCancha;
  desde?: string;
  canchaId?: number;
  turnos: number;
}

const acotarTurnos = (valor: number | undefined, tope: number) =>
  Math.min(Math.max(1, tope), Math.max(1, valor ?? 1));

const libre = (tipo: TipoDelMapa | undefined, desde: string | undefined, canchaId: number | undefined, turnos: number) =>
  Boolean(tipo && desde && canchasParaElBloque(tipo, desde, turnos).some((c) => c.cancha.id === canchaId && c.estado === "DISPONIBLE"));

/**
 * Lo que se ve con la elección hecha: el tipo, sus bloques de horas, el bloque elegido y la cancha.
 * La cancha pedida (sin hora, desde el catálogo) se busca en la primera hora donde esté libre.
 */
function derivar(mapa: MapaDelDia | undefined, eleccion: Eleccion, topeDeTurnos: number, pedida?: number) {
  const tipo = mapa?.tipos.find((t) => t.tipo === eleccion.tipo) ?? mapa?.tipos[0];
  const horas = tipo && mapa ? bloquesPorJugar(tipo, mapa.ahora, mapa.adelanto, eleccion.turnos) : [];
  const horaDeLaPedida = pedida === undefined ? undefined : horas.find((h) => h.caben && libre(tipo, h.desde, pedida, eleccion.turnos));
  const hora: BloqueDeHoras | undefined = horas.find((h) => h.desde === eleccion.desde) ?? horaDeLaPedida ?? horas.find((h) => h.libres > 0);
  const buscada = eleccion.canchaId ?? pedida;
  const elegidaAMano = libre(tipo, hora?.desde, buscada, eleccion.turnos);
  const canchas = tipo && hora?.caben ? canchasParaElBloque(tipo, hora.desde, eleccion.turnos) : [];
  const elegida: CanchaDelMapa | undefined = elegidaAMano
    ? canchas.find((c) => c.cancha.id === buscada)?.cancha
    : tipo && hora?.caben ? sugerirCanchaParaBloque(tipo, hora.desde, eleccion.turnos) : undefined;
  const maximoParaLaHora = tipo && hora ? maximoDeTurnosDesde(tipo, hora.desde, topeDeTurnos) : topeDeTurnos;
  const empezados = tipo && mapa ? turnosEmpezados(tipo, mapa.ahora) : 0;
  const nombreDeLaPedida = tipo?.canchas.find((c) => c.id === pedida)?.nombre;
  const avisoDeLaPedida = nombreDeLaPedida && hora && !elegidaAMano
    ? avisoDeCanchaPedida(nombreDeLaPedida, horaDeLaPedida ? hora.desde : undefined, elegida)
    : undefined;
  return { tipo, horas, hora, canchas, elegida, elegidaAMano, esSugerida: Boolean(elegida) && !elegidaAMano, empezados, maximoParaLaHora, avisoDeLaPedida };
}

function avisoDeCanchaPedida(nombre: string, hora: string | undefined, otra: CanchaDelMapa | undefined): string {
  const motivo = hora ? `La ${nombre} no está libre a las ${hora}.` : `La ${nombre} no tiene turnos libres este día.`;
  return otra ? `${motivo} Te sugerimos la ${otra.nombre}.` : motivo;
}

function avisoDeCanchaOcupada(nombre: string, hora: string, turnos: number, otra: CanchaDelMapa | undefined): string {
  if (otra) return `La ${nombre} se ocupó. Te dejamos la ${otra.nombre}.`;
  return turnos > 1
    ? `La ${nombre} se ocupó. Para ${turnos} turnos desde las ${hora} ya no quedan canchas libres.`
    : `La ${nombre} se ocupó. A las ${hora} ya no quedan canchas libres.`;
}

function avisoDeCanchaPorDuracion(nombre: string, turnos: number, otra: CanchaDelMapa | undefined): string {
  const base = `La ${nombre} no está libre para ${turnos} turnos seguidos.`;
  return otra ? `${base} Te dejamos la ${otra.nombre}.` : base;
}

/** Al cambiar la duración, mantiene la cancha si alcanza; si no, la suelta y prepara el aviso. */
function cambioDeDuracion(
  eleccion: Eleccion,
  nuevos: number,
  vista: ReturnType<typeof derivar>,
  nombreAntes?: string,
): { eleccion: Eleccion; aviso?: string } {
  const actualId = eleccion.canchaId;
  if (actualId === undefined || libre(vista.tipo, vista.hora?.desde, actualId, nuevos)) {
    return { eleccion: { ...eleccion, turnos: nuevos } };
  }
  const nombre = vista.canchas.find((c) => c.cancha.id === actualId)?.cancha.nombre ?? nombreAntes;
  const otra = vista.tipo && vista.hora ? sugerirCanchaParaBloque(vista.tipo, vista.hora.desde, nuevos) : undefined;
  return {
    eleccion: { ...eleccion, turnos: nuevos, canchaId: undefined },
    aviso: nombre ? avisoDeCanchaPorDuracion(nombre, nuevos, otra) : undefined,
  };
}

/**
 * La elección de uno o varios turnos seguidos, primero el horario y después la cancha, sobre el mapa
 * del día en vivo. Sin cancha elegida sugiere la primera libre; si la elegida se ocupa, avisa.
 */
export function useEleccionDelTurno(inicial: EleccionInicial = {}, topeDeTurnos = 4) {
  const tope = Math.max(1, topeDeTurnos);
  const { mapa, fechaElegida, cargando, error, conexion, elegirFecha: pedirFecha } = useMapaDelDia(inicial.fecha);
  const [eleccion, setEleccion] = useState<Eleccion>({
    tipo: inicial.tipo,
    desde: inicial.desde,
    canchaId: inicial.desde ? inicial.canchaId : undefined,
    turnos: acotarTurnos(inicial.turnos, tope),
  });
  const [pedida, setPedida] = useState(inicial.desde ? undefined : inicial.canchaId);
  const [aviso, setAviso] = useState<string>();
  const [elegidaAntes, setElegidaAntes] = useState<CanchaDelMapa>();
  const turnosAcotados = acotarTurnos(eleccion.turnos, tope);
  const vigente = turnosAcotados === eleccion.turnos ? eleccion : { ...eleccion, turnos: turnosAcotados };
  const vistaCompleta = derivar(mapa, vigente, tope, pedida);
  const { avisoDeLaPedida, ...vista } = vistaCompleta;

  // Ajuste durante el render: la cancha elegida a mano dejó de cubrir todo el bloque en vivo.
  const nombreAntes = elegidaAntes?.nombre ?? vista.tipo?.canchas.find((c) => c.id === vigente.canchaId)?.nombre;
  if (mapa && vigente.canchaId !== undefined && !vista.elegidaAMano) {
    if (nombreAntes && vista.hora) setAviso(avisoDeCanchaOcupada(nombreAntes, vista.hora.desde, vigente.turnos, vista.elegida));
    setEleccion({ ...vigente, canchaId: undefined });
  }

  return {
    mapa, fechaElegida, cargando, error, conexion, topeDeTurnos: tope,
    turnosElegidos: vigente.turnos, aviso: aviso ?? avisoDeLaPedida, desdeElegida: vigente.desde, ...vista,
    elegirTipo(tipo: TipoDeCancha) { setAviso(undefined); setPedida(undefined); setEleccion({ tipo, turnos: vigente.turnos }); },
    elegirHora(desde: string) { if (desde !== vigente.desde) { setAviso(undefined); setEleccion({ ...vigente, desde, canchaId: undefined }); } },
    elegirTurnos(cantidad: number) {
      const nuevos = acotarTurnos(cantidad, tope);
      if (nuevos === vigente.turnos) return;
      const resultado = cambioDeDuracion(vigente, nuevos, vistaCompleta, nombreAntes);
      setAviso(resultado.aviso);
      setEleccion(resultado.eleccion);
    },
    elegirCancha(canchaId: number) {
      const cancha = vista.canchas.find((c) => c.cancha.id === canchaId && c.estado === "DISPONIBLE")?.cancha;
      if (!cancha) return;
      setAviso(undefined); setPedida(undefined); setElegidaAntes(cancha);
      setEleccion({ ...vigente, desde: vista.hora?.desde, canchaId });
    },
    elegirFecha(fecha: string) { setAviso(undefined); setEleccion({ tipo: vigente.tipo, turnos: vigente.turnos }); pedirFecha(fecha); },
  };
}
