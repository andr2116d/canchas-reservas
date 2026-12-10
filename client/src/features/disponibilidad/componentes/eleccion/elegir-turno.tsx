"use client";

import { useLayoutEffect, useState } from "react";
import type { Caracteristica } from "@/compartido/canchas/caracteristicas";
import { NOMBRE_DEL_TIPO } from "@/compartido/canchas/tipo-de-cancha";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { sumarDias } from "@/compartido/ui/fecha-en-lima";
import type { MapaDelDia } from "../../servicios/disponibilidad";
import { type EleccionInicial, useEleccionDelTurno } from "../../hooks/use-eleccion-del-turno";
import { textoDeLasFranjas } from "../../utilidades/franjas-del-dia";
import type { ContextoDelMapa } from "../tu-turno";
import { CintaDeHoras } from "./cinta-de-horas";
import { ControlesDeLaEleccion } from "./controles-de-la-eleccion";
import { PaseDelTurno } from "./pase-del-turno";
import { ZonasDelLocal } from "./zonas-del-local";

export interface ElegirTurnoProps {
  contexto: ContextoDelMapa;
  inicial?: EleccionInicial;
  /** Los detalles de cada cancha por su id, como «Techada»; salen de los datos del club. */
  caracteristicas?: Partial<Record<number, Caracteristica[]>>;
}

const SIN_TURNOS = {
  CERRADO: "El local no abre este día. Elige otra fecha.",
  SIN_HORARIO: "Todavía no hay horario de atención: aún no hay turnos para reservar.",
} as const;

type Eleccion = ReturnType<typeof useEleccionDelTurno>;

/** Por qué no hay horas y, si hay un día siguiente que se puede consultar, el paso para verlo. */
function Aviso({ texto, alVerElSiguiente }: { texto: string; alVerElSiguiente?: () => void }) {
  return (
    <div className="eleccion-del-turno__aviso">
      <p className="text-grava">{texto}</p>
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

/** Qué cancha queda elegida y por qué: la sugerida o la que se tocó. */
function guiaDeLaCancha({ elegida, esSugerida }: Eleccion): string {
  if (!elegida) return "A esta hora no queda ninguna cancha libre. Elige otra hora.";
  return esSugerida ? `Te sugerimos la ${elegida.nombre}, la primera libre. Toca otra si la prefieres.` : `Elegiste la ${elegida.nombre}.`;
}

/** Las horas del día en la cinta, con el precio de cada franja una sola vez. */
function HorasDelDia({ eleccion, inicioDeLaNoche }: { eleccion: Eleccion; inicioDeLaNoche: string }) {
  return (
    <section aria-labelledby="horas-del-dia" className="eleccion-del-turno__horas">
      <div className="eleccion-del-turno__titulo">
        <h2 id="horas-del-dia">¿A qué hora?</h2>
        <p>{textoDeLasFranjas(eleccion.horas, inicioDeLaNoche)}</p>
      </div>
      {eleccion.empezados > 0 && <p className="eleccion-del-turno__nota">{empezadosEnPalabras(eleccion.empezados)}</p>}
      <CintaDeHoras horas={eleccion.horas} elegida={eleccion.hora?.desde} alElegir={eleccion.elegirHora} />
    </section>
  );
}

function EleccionDelTurno({ contexto, inicial, caracteristicas = {} }: ElegirTurnoProps) {
  const eleccion = useEleccionDelTurno(inicial);
  const { mapa, tipo, hora, elegida } = eleccion;
  if (!mapa) return eleccion.error ? <p role="alert" className="font-semibold text-error">{eleccion.error}</p> : <CargaDeContenido texto="Cargando turnos…" />;

  const motivo = motivoSinHoras(eleccion);
  return (
    <div className="eleccion-del-turno">
      <ControlesDeLaEleccion
        mapa={mapa} tipo={tipo?.tipo} conexion={eleccion.conexion} cargando={eleccion.cargando}
        alElegirTipo={eleccion.elegirTipo} alElegirFecha={eleccion.elegirFecha}
      />
      {eleccion.error && <p role="alert" className="font-semibold text-error">{eleccion.error}</p>}
      {motivo && <Aviso texto={motivo} alVerElSiguiente={siguienteDia(mapa, eleccion.elegirFecha)} />}
      {!motivo && tipo?.estado === "CON_TURNOS" && (
        <div className="eleccion-del-turno__cuerpo">
          <HorasDelDia eleccion={eleccion} inicioDeLaNoche={tipo.inicioDeLaNoche} />
          {hora && (
            <section aria-labelledby="canchas-del-dia" className="eleccion-del-turno__canchas">
              <div className="eleccion-del-turno__titulo">
                <h2 id="canchas-del-dia">¿En qué cancha?</h2>
                <p>{hora.libres} de {hora.total} libres a las {hora.desde}</p>
              </div>
              <ZonasDelLocal desde={hora.desde} canchas={eleccion.canchas} elegidaId={elegida?.id} caracteristicas={caracteristicas} alElegir={eleccion.elegirCancha} />
              <p className="eleccion-del-turno__nota">{guiaDeLaCancha(eleccion)}</p>
            </section>
          )}
          <PaseDelTurno
            contexto={contexto} fecha={mapa.fecha} aviso={eleccion.aviso}
            elegido={hora && elegida && { tipo: tipo.tipo, turno: hora, cancha: elegida }}
            detalles={elegida ? (caracteristicas[elegida.id] ?? []) : []}
            sinTurno={hora ? "A esta hora no queda ninguna cancha libre. Prueba otra hora." : "Elige una hora con canchas libres."}
          />
        </div>
      )}
    </div>
  );
}

/** El día, la hora y la cancha en vivo. Cada visita con una hora en la dirección parte de esa hora. */
export function ElegirTurno(props: ElegirTurnoProps) {
  const [visita, setVisita] = useState(0);
  const horaEnLaDireccion = props.inicial?.desde;
  useLayoutEffect(() => {
    if (horaEnLaDireccion) return () => setVisita((anterior) => anterior + 1);
  }, [horaEnLaDireccion]);

  return <EleccionDelTurno key={visita} {...props} />;
}
