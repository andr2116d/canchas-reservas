"use client";

import type { CSSProperties } from "react";
import { marcasDeLaLinea } from "../../utilidades/plano-del-local";
import { usePartido } from "../partido/contexto-del-partido";

const lugar = (valor: number) => ({ "--lugar": valor }) as CSSProperties;

/**
 * La línea del día: una barra por hora con cuántas canchas quedan libres, la pista que pasa del sol a
 * la noche y el botón que se desliza a la hora elegida. Se arrastra, se toca o se mueve con el teclado.
 */
export function LineaDeLaHora() {
  const { horas, hora, elegirHora } = usePartido();
  if (!hora || horas.length === 0) return null;
  const indice = Math.max(horas.findIndex((h) => h.desde === hora.desde), 0);
  const ultimo = Math.max(horas.length - 1, 1);
  const noche = horas.findIndex((h) => h.franja !== "DIA");
  const estilo = { "--avance": indice / ultimo, "--noche": noche === -1 ? 1.2 : noche / ultimo, "--horas": horas.length } as CSSProperties;
  return (
    <div className="linea-de-la-hora" style={estilo}>
      <ol aria-hidden="true" className="linea-de-la-hora__libres">
        {horas.map((h, i) => (
          <li key={h.desde} style={{ ...lugar(i / ultimo), "--alto": h.total ? h.libres / h.total : 0 } as CSSProperties} data-elegida={i === indice ? "" : undefined} data-vacia={h.libres === 0 ? "" : undefined} />
        ))}
      </ol>
      <div aria-hidden="true" className="linea-de-la-hora__pista">
        {noche > 0 && (
          <svg viewBox="0 0 24 24" className="linea-de-la-hora__luna" style={lugar(noche / ultimo)}>
            <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" fill="currentColor" />
          </svg>
        )}
        <span className="linea-de-la-hora__boton" />
      </div>
      <input
        type="range"
        aria-label="Mover la hora del plano"
        aria-valuetext={`a las ${hora.desde}, ${hora.libres === 1 ? "1 libre" : `${hora.libres} libres`}`}
        min={0}
        max={horas.length - 1}
        step={1}
        value={indice}
        disabled={horas.length < 2}
        onChange={(evento) => elegirHora(horas[Number(evento.target.value)].desde)}
      />
      <ol aria-hidden="true" className="linea-de-la-hora__marcas">
        {marcasDeLaLinea(horas.length).map((i) => (
          <li key={horas[i].desde} style={lugar(i / ultimo)} data-elegida={i === indice ? "" : undefined}>{horas[i].desde}</li>
        ))}
      </ol>
    </div>
  );
}
