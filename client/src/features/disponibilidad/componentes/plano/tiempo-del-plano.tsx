"use client";

import type { ReactNode } from "react";
import { diaLargo } from "@/compartido/ui/textos-del-local";
import { nombreCorto, numeroDelDia } from "../../utilidades/fechas-de-la-tira";
import { diaVecino, type EstadoEnElPlano, horaVecina, type Momento } from "../../utilidades/plano-del-local";
import { usePartido } from "../partido/contexto-del-partido";
import { LeyendaDelPlano } from "./leyenda-del-plano";
import { LineaDeLaHora } from "./linea-de-la-hora";

function Flecha({ hacia }: { hacia: "antes" | "despues" }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d={hacia === "antes" ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"} /></svg>;
}

interface PasoAPasoProps {
  que: "Día" | "Hora";
  anterior?: string;
  siguiente?: string;
  ir: (valor: string) => void;
  children: ReactNode;
}

/** Lo que se muestra entre una flecha a lo anterior y otra a lo siguiente; en los extremos se apagan. */
function PasoAPaso({ que, anterior, siguiente, ir, children }: PasoAPasoProps) {
  return (
    <div role="group" aria-label={`${que} del plano`} className="tiempo-del-plano__paso-a-paso">
      <button type="button" aria-label={`${que} anterior`} disabled={!anterior} onClick={() => anterior && ir(anterior)} className="tiempo-del-plano__flecha"><Flecha hacia="antes" /></button>
      {children}
      <button type="button" aria-label={`${que} siguiente`} disabled={!siguiente} onClick={() => siguiente && ir(siguiente)} className="tiempo-del-plano__flecha"><Flecha hacia="despues" /></button>
    </div>
  );
}

const LUZ_DEL_MOMENTO: Record<Momento, string> = {
  DIA: "Con luz de sol",
  ATARDECER: "Atardecer: se encienden las luces",
  NOCHE: "Bajo los reflectores",
};

/** El sol, el sol que se pone o la luna, según la luz con que se juega a esa hora. */
function IconoDelMomento({ momento }: { momento: Momento }) {
  const trazo = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const };
  if (momento === "NOCHE") return <svg aria-hidden="true" viewBox="0 0 24 24" className="tiempo-del-plano__icono"><path {...trazo} d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" /></svg>;
  const rayos = momento === "DIA" ? "M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" : "M12 4v3M4.9 8.9l1.4 1.4M19.1 8.9l-1.4 1.4M2 17h20M6 21h12";
  const sol = momento === "DIA" ? <circle {...trazo} cx="12" cy="12" r="4" /> : <path {...trazo} d="M7 17a5 5 0 0 1 10 0" />;
  return <svg aria-hidden="true" viewBox="0 0 24 24" className="tiempo-del-plano__icono">{sol}<path {...trazo} d={rayos} /></svg>;
}

/**
 * El tiempo de la maqueta: el día y la hora con sus flechas, con qué luz se juega, cuántas canchas hay
 * en cada estado y la línea del día. Todo cambia también en el panel de la foto.
 */
export function TiempoDelPlano({ momento, estados }: { momento: Momento; estados: EstadoEnElPlano[] }) {
  const { mapa, horas, hora, elegirHora, elegirFecha } = usePartido();
  if (!mapa) return <div className="tiempo-del-plano" />;
  return (
    <div className="tiempo-del-plano">
      <div className="tiempo-del-plano__cabeza">
        <PasoAPaso que="Día" anterior={diaVecino(mapa, -1)} siguiente={diaVecino(mapa, 1)} ir={elegirFecha}>
          <time dateTime={mapa.fecha} title={diaLargo(mapa.fecha)} className="tiempo-del-plano__fecha">
            <span className="tiempo-del-plano__nombre-del-dia">{nombreCorto(mapa.fecha, mapa.hoy)}</span>
            <span className="tiempo-del-plano__numero">{numeroDelDia(mapa.fecha)}</span>
          </time>
        </PasoAPaso>
        {hora ? (
          <PasoAPaso que="Hora" anterior={horaVecina(horas, hora.desde, -1)} siguiente={horaVecina(horas, hora.desde, 1)} ir={elegirHora}>
            <output key={hora.desde} aria-label="Hora que se ve en el plano" className="tiempo-del-plano__lectura tabular-nums">
              {hora.desde} <small>a {hora.hasta}{hora.corto ? ", corto" : ""}</small>
            </output>
          </PasoAPaso>
        ) : (
          <p className="tiempo-del-plano__sin-turnos">Este día ya no quedan turnos por jugar.</p>
        )}
      </div>
      {hora && (
        <div className="tiempo-del-plano__estado">
          <p key={momento} className="tiempo-del-plano__luz"><IconoDelMomento momento={momento} />{LUZ_DEL_MOMENTO[momento]}</p>
          <LeyendaDelPlano estados={estados} />
        </div>
      )}
      <LineaDeLaHora />
    </div>
  );
}
