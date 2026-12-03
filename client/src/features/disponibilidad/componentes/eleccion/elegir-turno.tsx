"use client";

import { useState } from "react";
import type { Caracteristica } from "@/compartido/canchas/caracteristicas";
import { NOMBRE_DEL_TIPO } from "@/compartido/canchas/tipo-de-cancha";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { type EleccionInicial, useEleccionDelTurno } from "../../hooks/use-eleccion-del-turno";
import { type ContextoDelMapa, TuTurno } from "../tu-turno";
import { CanchasDeLaHora } from "./canchas-de-la-hora";
import { ControlesDeLaEleccion } from "./controles-de-la-eleccion";
import { ListaDeHoras } from "./lista-de-horas";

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

const Aviso = ({ texto }: { texto: string }) => <p className="rounded-2xl border border-linea bg-papel p-5 text-grava">{texto}</p>;

const empezadosEnPalabras = (n: number) => (n === 1 ? "Ya empezó 1 turno de hoy." : `Ya empezaron ${n} turnos de hoy.`);

/** Por qué no hay horas para elegir, o nada si sí las hay. */
function motivoSinHoras(eleccion: ReturnType<typeof useEleccionDelTurno>): string | undefined {
  const { mapa, tipo, horas } = eleccion;
  if (!mapa) return undefined;
  if (mapa.local !== "ABIERTO") return SIN_TURNOS[mapa.local];
  if (!tipo) return "Todavía no hay canchas para reservar.";
  if (tipo.estado === "SIN_TARIFA") return `${NOMBRE_DEL_TIPO[tipo.tipo]} todavía no tiene precio: sus turnos aún no se pueden reservar.`;
  if (horas.length === 0) return "Ya no quedan turnos por jugar este día. Elige otra fecha.";
  return undefined;
}

/**
 * Reservar en tres decisiones: el día, la hora y la cancha. Las horas dicen cuántas canchas quedan
 * libres; al elegir una, se sugiere una cancha libre que se puede cambiar. Se actualiza sola.
 */
export function ElegirTurno({ contexto, inicial, caracteristicas = {} }: ElegirTurnoProps) {
  const hayTechadas = Object.values(caracteristicas).some((c) => c?.includes("TECHADA"));
  const [soloTechadas, setSoloTechadas] = useState(false);
  const esTechada = (cancha: { id: number }) => Boolean(caracteristicas[cancha.id]?.includes("TECHADA"));
  const eleccion = useEleccionDelTurno(inicial, soloTechadas ? esTechada : undefined);
  const { mapa, tipo, hora, elegida } = eleccion;
  if (!mapa) return eleccion.error ? <p role="alert" className="font-semibold text-error">{eleccion.error}</p> : <CargaDeContenido texto="Cargando turnos…" />;

  const motivo = motivoSinHoras(eleccion);
  const canchas = soloTechadas ? eleccion.canchas.filter((c) => esTechada(c.cancha)) : eleccion.canchas;
  return (
    <div className="eleccion-del-turno flex flex-col gap-5">
      <ControlesDeLaEleccion
        mapa={mapa} tipo={tipo?.tipo} conexion={eleccion.conexion} cargando={eleccion.cargando}
        alElegirTipo={eleccion.elegirTipo} alElegirFecha={eleccion.elegirFecha}
      />
      {eleccion.error && <p role="alert" className="font-semibold text-error">{eleccion.error}</p>}
      {motivo && <Aviso texto={motivo} />}
      {!motivo && tipo?.estado === "CON_TURNOS" && (
        <div className="eleccion-del-turno__cuerpo">
          <section aria-label="Horas" className="rounded-3xl border border-linea bg-papel p-2">
            {eleccion.empezados > 0 && <p className="px-3 pt-2 text-xs text-grava">{empezadosEnPalabras(eleccion.empezados)}</p>}
            <ListaDeHoras horas={eleccion.horas} elegida={hora?.desde} inicioDeLaNoche={tipo.inicioDeLaNoche} alElegir={eleccion.elegirHora} />
          </section>
          {hora && (
            <section aria-labelledby="canchas-de-la-hora" className="flex min-w-0 flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 id="canchas-de-la-hora" className="font-titular text-4xl leading-none font-black text-cancha">
                  {NOMBRE_DEL_TIPO[tipo.tipo]} a las {hora.desde}
                </h2>
                {hayTechadas && (
                  <button type="button" aria-pressed={soloTechadas} onClick={() => setSoloTechadas(!soloTechadas)} className="filtro-de-eleccion">Solo techadas</button>
                )}
              </div>
              <CanchasDeLaHora tipo={tipo.tipo} desde={hora.desde} canchas={canchas} elegidaId={elegida?.id} esSugerida={eleccion.esSugerida} caracteristicas={caracteristicas} alElegir={eleccion.elegirCancha} />
            </section>
          )}
          <TuTurno
            contexto={contexto} fecha={mapa.fecha} porcentaje={mapa.adelanto} aviso={eleccion.aviso}
            elegido={hora && elegida && { tipo: tipo.tipo, turno: hora, cancha: elegida }}
            sinTurno={hora ? "A esta hora no queda ninguna cancha que cumpla lo que buscas. Prueba otra hora." : "Elige una hora con canchas libres."}
          />
        </div>
      )}
    </div>
  );
}
