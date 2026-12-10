"use client";

import { type RefObject, useLayoutEffect, useRef, useState } from "react";
import type { Caracteristica } from "@/compartido/canchas/caracteristicas";
import { NOMBRE_DEL_TIPO } from "@/compartido/canchas/tipo-de-cancha";
import { direccionDeLaEleccion } from "@/compartido/sitio/direccion-de-reservar";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { sumarDias } from "@/compartido/ui/fecha-en-lima";
import { diaLargo } from "@/compartido/ui/textos-del-local";
import type { MapaDelDia } from "../../servicios/disponibilidad";
import { type EleccionInicial, useEleccionDelTurno } from "../../hooks/use-eleccion-del-turno";
import type { ContextoDelMapa } from "../tu-turno";
import { CintaDeHoras } from "./cinta-de-horas";
import { ControlesDeLaEleccion } from "./controles-de-la-eleccion";
import { PaseDelTurno } from "./pase-del-turno";
import { SelectorDeTurnos } from "./selector-de-turnos";
import { ZonasDelLocal } from "./zonas-del-local";

export interface ElegirTurnoProps {
  contexto: ContextoDelMapa;
  inicial?: EleccionInicial;
  /** Los detalles de cada cancha por su id, como «Techada»; salen de los datos del club. */
  caracteristicas?: Partial<Record<number, Caracteristica[]>>;
  /** Tope de turnos seguidos por reserva que fijó administración. */
  topeDeTurnos?: number;
}

const SIN_TURNOS = {
  CERRADO: "El local no abre este día. Elige otra fecha.",
  SIN_HORARIO: "Todavía no hay horario de atención: aún no hay turnos para reservar.",
} as const;

type Eleccion = ReturnType<typeof useEleccionDelTurno>;
type Horario = Pick<EleccionInicial, "fecha" | "tipo"> & { desde: string };
type TituloDeLaVista = RefObject<HTMLHeadingElement | null>;

/** Por qué no hay horas y, si hay un día siguiente que se puede consultar, el paso para verlo. */
function Aviso({ texto, alVerElSiguiente }: { texto: string; alVerElSiguiente?: () => void }) {
  return (
    <div className="eleccion-del-turno__aviso">
      <p>{texto}</p>
      {alVerElSiguiente && <button type="button" onClick={alVerElSiguiente} className="eleccion-del-turno__siguiente">Ver el día siguiente</button>}
    </div>
  );
}

/** Ver el día siguiente tiene sentido si el local cerró o ya no quedan horas, y si ese día se puede consultar. */
function siguienteDia(mapa: MapaDelDia, elegirFecha: (fecha: string) => void) {
  const sinHorasEseDia = mapa.local === "CERRADO" || mapa.tipos.some((t) => t.estado === "CON_TURNOS");
  const siguiente = sumarDias(mapa.fecha, 1);
  return sinHorasEseDia && siguiente <= mapa.ultimaFecha ? () => elegirFecha(siguiente) : undefined;
}

const empezadosEnPalabras = (n: number) => (n === 1 ? "Ya empezó 1 turno de hoy." : `Ya empezaron ${n} turnos de hoy.`);

/** Por qué no hay horas para elegir, o nada si sí las hay. */
function motivoSinHoras(eleccion: Eleccion): string | undefined {
  const { mapa, tipo, horas } = eleccion;
  if (!mapa) return undefined;
  if (mapa.local !== "ABIERTO") return SIN_TURNOS[mapa.local];
  if (!tipo) return "Todavía no hay canchas para reservar.";
  if (tipo.estado === "SIN_TARIFA") return `${NOMBRE_DEL_TIPO[tipo.tipo]} todavía no tiene precio: sus turnos aún no se pueden reservar.`;
  if (horas.length === 0) return "Ya no quedan turnos por jugar este día.";
  return undefined;
}

/** Hasta dónde se ve la página sin que la tape lo fijo de abajo (la barra de pestañas y el pase). */
function bordeVisibleDeAbajo(): number {
  const relleno = Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingBottom);
  return window.innerHeight - (Number.isNaN(relleno) ? 0 : relleno);
}

/** Qué cancha queda elegida y por qué: la sugerida o la que se tocó. */
function guiaDeLaCancha({ elegida, esSugerida, turnosElegidos }: Eleccion): string {
  if (!elegida) {
    return turnosElegidos > 1
      ? `No quedan canchas libres para ${turnosElegidos} turnos seguidos a esta hora. Prueba con menos turnos o elige otra hora.`
      : "A esta hora no queda ninguna cancha libre. Elige otra hora.";
  }
  return esSugerida ? `Te sugerimos la ${elegida.nombre}, la primera libre. Toca otra si la prefieres.` : `Elegiste la ${elegida.nombre}.`;
}

/** Las horas del día y sus precios, agrupados por franja. */
function HorasDelDia({ eleccion, mapa, titulo, alElegir }: {
  eleccion: Eleccion; mapa: MapaDelDia; titulo: TituloDeLaVista; alElegir: (desde: string) => void;
}) {
  const motivo = motivoSinHoras(eleccion);
  const esperandoOtroDia = mapa.fecha !== eleccion.fechaElegida;
  const duracionHoras = eleccion.tipo?.estado === "CON_TURNOS" ? eleccion.tipo.duracionDelTurnoHoras : 1;
  return (
    <>
      <ControlesDeLaEleccion
        mapa={mapa} tipo={eleccion.tipo?.tipo} turnos={eleccion.turnosElegidos} topeDeTurnos={eleccion.topeDeTurnos}
        duracionHoras={duracionHoras} conexion={eleccion.conexion} cargando={eleccion.cargando}
        alElegirTipo={eleccion.elegirTipo} alElegirFecha={eleccion.elegirFecha} alElegirTurnos={eleccion.elegirTurnos}
      />
      <section aria-labelledby="horas-del-dia" className="eleccion-del-turno__horas">
        <div className="eleccion-del-turno__titulo">
          <h2 id="horas-del-dia" ref={titulo} tabIndex={-1}>Horario</h2>
          {!motivo && !esperandoOtroDia && <p>Elige una hora para ver las canchas.</p>}
        </div>
        {esperandoOtroDia ? (!eleccion.error && <CargaDeContenido texto="Cargando horarios…" />) : motivo ? (
          <Aviso texto={motivo} alVerElSiguiente={siguienteDia(mapa, eleccion.elegirFecha)} />
        ) : (
          <>
            {eleccion.empezados > 0 && <p className="eleccion-del-turno__nota">{empezadosEnPalabras(eleccion.empezados)}</p>}
            <CintaDeHoras horas={eleccion.horas} elegida={eleccion.desdeElegida} alElegir={alElegir} />
          </>
        )}
      </section>
    </>
  );
}

function CanchasDelHorario({ eleccion, mapa, horario, titulo, alVolver, contexto, caracteristicas = {} }: {
  eleccion: Eleccion; mapa: MapaDelDia; horario: Horario; titulo: TituloDeLaVista; alVolver: () => void;
} & Pick<ElegirTurnoProps, "contexto" | "caracteristicas">) {
  const { hora, tipo, elegida } = eleccion;
  const coincide = hora?.desde === horario.desde && (!horario.tipo || tipo?.tipo === horario.tipo)
    && (!horario.fecha || mapa.fecha === horario.fecha);
  const turno = coincide && tipo && hora?.caben ? { hora, tipo: tipo.tipo } : undefined;
  const duracionHoras = tipo?.estado === "CON_TURNOS" ? tipo.duracionDelTurnoHoras : 1;

  return (
    <>
      <div className="eleccion-del-turno__retorno">
        <button type="button" onClick={alVolver}>
          <span aria-hidden="true">‹</span>
          Cambiar horario
        </button>
        {turno && <p>{diaLargo(mapa.fecha)} · {NOMBRE_DEL_TIPO[turno.tipo]} · <strong>{turno.hora.desde}–{turno.hora.hasta}</strong></p>}
        {coincide && eleccion.topeDeTurnos > 1 && (
          <SelectorDeTurnos
            valor={eleccion.turnosElegidos} tope={eleccion.topeDeTurnos} maximoDisponible={eleccion.maximoParaLaHora}
            duracionHoras={duracionHoras} compacto alElegir={eleccion.elegirTurnos}
          />
        )}
      </div>
      <div className="eleccion-del-turno__cuerpo">
        <section aria-labelledby="canchas-del-dia" className="eleccion-del-turno__canchas">
          <div className="eleccion-del-turno__titulo">
            <h2 id="canchas-del-dia" ref={titulo} tabIndex={-1}>Elige la cancha</h2>
            {turno && <p>{turno.hora.libres} de {turno.hora.total} libres</p>}
          </div>
          {turno ? (
            <>
              <ZonasDelLocal desde={turno.hora.desde} canchas={eleccion.canchas} elegidaId={elegida?.id} caracteristicas={caracteristicas} alElegir={eleccion.elegirCancha} />
              <p aria-live="polite" className="eleccion-del-turno__nota">
                {eleccion.aviso && !elegida ? eleccion.aviso : guiaDeLaCancha(eleccion)}
              </p>
            </>
          ) : <p role="status" className="eleccion-del-turno__nota">Ese horario ya no está disponible.</p>}
        </section>
        {turno && elegida && (
          <PaseDelTurno
            contexto={contexto} fecha={mapa.fecha} aviso={eleccion.aviso}
            elegido={{ tipo: turno.tipo, turno: turno.hora, cancha: elegida }}
            detalles={caracteristicas[elegida.id] ?? []}
          />
        )}
      </div>
    </>
  );
}

function EleccionDelTurno({ contexto, inicial, caracteristicas, topeDeTurnos = 4 }: ElegirTurnoProps) {
  const eleccion = useEleccionDelTurno(inicial, topeDeTurnos);
  const { mapa, tipo } = eleccion;
  const [horario, fijarHorario] = useState<Horario | undefined>(() =>
    inicial?.desde ? { fecha: inicial.fecha, tipo: inicial.tipo, desde: inicial.desde } : undefined);
  const [huboCambio, indicarCambio] = useState(false);
  const zonaDeEleccion = useRef<HTMLDivElement>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const vista = horario ? "canchas" : "horario";
  useLayoutEffect(() => {
    if (!huboCambio || !titulo.current || !zonaDeEleccion.current) return;
    titulo.current.focus({ preventScroll: true });
    const zona = zonaDeEleccion.current;
    const margen = Number.parseFloat(getComputedStyle(zona).scrollMarginTop);
    if (zona.getBoundingClientRect().top < margen || titulo.current.getBoundingClientRect().bottom > bordeVisibleDeAbajo()) {
      zona.scrollIntoView?.({ block: "start", behavior: "instant" });
    }
  }, [vista, huboCambio]);

  if (!mapa) return eleccion.error ? <p role="alert" className="font-semibold text-error">{eleccion.error}</p> : <CargaDeContenido texto="Cargando turnos…" />;

  function avanzar(desde: string) {
    eleccion.elegirHora(desde);
    fijarHorario({ fecha: mapa?.fecha, tipo: tipo?.tipo, desde });
    indicarCambio(true);
  }

  return (
    <div ref={zonaDeEleccion} className="eleccion-del-turno" data-vista={vista} data-transicion={huboCambio || undefined}>
      {eleccion.error && <p role="alert" className="font-semibold text-error">{eleccion.error}</p>}
      {horario ? (
        <CanchasDelHorario
          eleccion={eleccion} mapa={mapa} horario={horario} titulo={titulo} contexto={contexto} caracteristicas={caracteristicas}
          alVolver={() => { fijarHorario(undefined); indicarCambio(true); }}
        />
      ) : (
        <HorasDelDia eleccion={eleccion} mapa={mapa} titulo={titulo} alElegir={avanzar} />
      )}
    </div>
  );
}

/**
 * El día, la hora y la cancha en vivo. Parte de nuevo cuando cambia lo que trae la dirección y,
 * si trae una hora, también al volver a la página: Next la oculta sin desmontarla.
 */
export function ElegirTurno(props: ElegirTurnoProps) {
  const [visita, setVisita] = useState(0);
  const horaEnLaDireccion = props.inicial?.desde;
  useLayoutEffect(() => {
    if (horaEnLaDireccion) return () => setVisita((anterior) => anterior + 1);
  }, [horaEnLaDireccion]);

  return <EleccionDelTurno key={`${direccionDeLaEleccion(props.inicial ?? {})}#${visita}`} {...props} />;
}
