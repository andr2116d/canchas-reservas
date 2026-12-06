"use client";

import { type CSSProperties, useEffect, useRef } from "react";
import { enSoles } from "@/compartido/ui/textos-del-local";
import { duraUnaHora } from "../../utilidades/duracion-del-turno";
import type { HoraDelTipo } from "../../utilidades/turnos-por-hora";

interface CintaDeHorasProps {
  horas: HoraDelTipo[];
  elegida?: string;
  alElegir: (desde: string) => void;
}

const libresEnPalabras = ({ libres, total }: HoraDelTipo) =>
  libres === 0 ? "sin canchas libres" : `${libres} de ${total} ${total === 1 ? "cancha libre" : "canchas libres"}`;

/** Quedan pocas cuando está libre una de cada cinco o menos: ahí se dice cuántas. */
const quedanPocas = ({ libres, total }: HoraDelTipo) => libres > 0 && libres <= Math.max(1, Math.ceil(total / 5));

function notaDeLaHora(hora: HoraDelTipo): string {
  if (hora.libres === 0) return "Llena";
  return quedanPocas(hora) ? `Quedan ${hora.libres}` : `${hora.libres} libres`;
}

/** Cuando la cinta se desliza de lado (celular), deja la hora elegida al centro sin mover la página. */
function useCentrarLaElegida(elegida?: string) {
  const cinta = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const contenedor = cinta.current;
    const hora = contenedor?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!contenedor || !hora || contenedor.scrollWidth <= contenedor.clientWidth) return;
    contenedor.scrollLeft = hora.offsetLeft - (contenedor.clientWidth - hora.offsetWidth) / 2;
  }, [elegida]);
  return cinta;
}

/**
 * Las horas del día como una cinta de marcador: cada una se llena desde abajo según cuántas
 * canchas quedan libres, y la noche se ve más oscura. En el celular se desliza de lado.
 */
export function CintaDeHoras({ horas, elegida, alElegir }: CintaDeHorasProps) {
  const cinta = useCentrarLaElegida(elegida);
  return (
    <div ref={cinta} role="group" aria-label="Hora de inicio" className="cinta-de-horas">
      {horas.map((hora) => (
        <button
          key={hora.desde}
          type="button"
          aria-pressed={hora.desde === elegida}
          aria-label={`${hora.desde} a ${hora.hasta} · ${enSoles(hora.precio)} · ${libresEnPalabras(hora)}`}
          disabled={hora.libres === 0}
          onClick={() => alElegir(hora.desde)}
          data-franja={hora.franja}
          data-pocas={quedanPocas(hora) ? "" : undefined}
          style={{ "--libres": hora.libres / Math.max(hora.total, 1) } as CSSProperties}
          className="cinta-de-horas__hora"
        >
          <span aria-hidden="true" className="cinta-de-horas__nivel" />
          <span className="cinta-de-horas__desde">{hora.desde}</span>
          {!duraUnaHora(hora) && <span className="cinta-de-horas__hasta">a {hora.hasta}{hora.corto ? " · corto" : ""}</span>}
          <span className="cinta-de-horas__nota">{notaDeLaHora(hora)}</span>
        </button>
      ))}
    </div>
  );
}
