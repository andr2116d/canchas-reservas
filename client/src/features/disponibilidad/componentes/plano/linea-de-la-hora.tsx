"use client";

import type { CSSProperties } from "react";
import { nombreCorto, numeroDelDia } from "../../utilidades/fechas-de-la-tira";
import { horaVecina, marcasDeLaLinea } from "../../utilidades/plano-del-local";
import { usePartido } from "../partido/contexto-del-partido";

function Flecha({ hacia }: { hacia: "antes" | "despues" }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.5"><path d={hacia === "antes" ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"} /></svg>;
}

/** Las flechas a la hora anterior y a la siguiente; en los extremos se apagan. */
function FlechasDeLaHora({ desde }: { desde: string }) {
  const { horas, elegirHora } = usePartido();
  const anterior = horaVecina(horas, desde, -1);
  const siguiente = horaVecina(horas, desde, 1);
  return (
    <div className="linea-de-la-hora__flechas">
      <button type="button" aria-label="Hora anterior" disabled={!anterior} onClick={() => anterior && elegirHora(anterior)}><Flecha hacia="antes" /></button>
      <button type="button" aria-label="Hora siguiente" disabled={!siguiente} onClick={() => siguiente && elegirHora(siguiente)}><Flecha hacia="despues" /></button>
    </div>
  );
}

/**
 * La hora que se ve en la maqueta, en una línea del día que pasa de la luz del sol a la de la noche.
 * Se arrastra, se mueve con el teclado o con las flechas, y cambia también en el panel de la foto.
 */
export function LineaDeLaHora() {
  const { mapa, tipo, horas, hora, elegirHora } = usePartido();
  if (!mapa || !hora || horas.length === 0) return null;
  const indice = Math.max(horas.findIndex((h) => h.desde === hora.desde), 0);
  const ultimo = Math.max(horas.length - 1, 1);
  const noche = horas.findIndex((h) => h.franja !== "DIA");
  // El aviso de la noche se esconde si la hora elegida le cae encima.
  const avisarLaNoche = noche > 0 && Math.abs(noche - indice) / ultimo > 0.3;
  const estilo = { "--avance": indice / ultimo, "--noche": noche === -1 ? 1.2 : noche / ultimo } as CSSProperties;
  return (
    <div className="linea-de-la-hora" style={estilo}>
      <span className="linea-de-la-hora__dia">{nombreCorto(mapa.fecha, mapa.hoy)} {numeroDelDia(mapa.fecha)}</span>
      <div className="linea-de-la-hora__pista">
        <output aria-label="Hora que se ve en el plano" className="linea-de-la-hora__actual tabular-nums">{hora.desde}</output>
        {avisarLaNoche && tipo?.estado === "CON_TURNOS" && <span className="linea-de-la-hora__noche">noche desde las {tipo.inicioDeLaNoche}</span>}
        <input
          type="range"
          aria-label="Mover la hora del plano"
          aria-valuetext={`a las ${hora.desde}`}
          min={0}
          max={horas.length - 1}
          step={1}
          value={indice}
          disabled={horas.length < 2}
          onChange={(evento) => elegirHora(horas[Number(evento.target.value)].desde)}
        />
        <ol aria-hidden="true" className="linea-de-la-hora__marcas">
          {marcasDeLaLinea(horas.length).map((i) => <li key={horas[i].desde} style={{ "--lugar": i / ultimo } as CSSProperties}>{horas[i].desde}</li>)}
        </ol>
      </div>
      <FlechasDeLaHora desde={hora.desde} />
    </div>
  );
}
