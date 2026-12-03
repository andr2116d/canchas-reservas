"use client";

import { Fragment, useState } from "react";
import { enSoles } from "@/compartido/ui/textos-del-local";
import type { HoraDelTipo } from "../../utilidades/turnos-por-hora";
import { textoDeLaFranja } from "../../utilidades/textos-del-mapa";

interface ListaDeHorasProps {
  horas: HoraDelTipo[];
  elegida?: string;
  inicioDeLaNoche: string;
  alElegir: (desde: string) => void;
}

const libresEnPalabras = ({ libres, total }: HoraDelTipo) =>
  libres === 0 ? "sin canchas libres" : `${libres} de ${total} ${total === 1 ? "cancha libre" : "canchas libres"}`;

/** Barra que reparte las canchas de esa hora en libres, por liberarse y ocupadas: sirve igual con 4 que con 50. */
function BarraDeLibres({ hora }: { hora: HoraDelTipo }) {
  const pendientes = hora.estados.filter((e) => e === "PENDIENTE").length;
  const ancho = (cantidad: number) => `${(cantidad / Math.max(hora.total, 1)) * 100}%`;
  return (
    <span aria-hidden="true" className="barra-de-libres">
      <span className="barra-de-libres__libres" style={{ width: ancho(hora.libres) }} />
      <span className="barra-de-libres__pendientes" style={{ width: ancho(pendientes) }} />
    </span>
  );
}

type Franja = "DIA" | "NOCHE";

/** Un turno que empieza de día y termina de noche se busca de día: es cuando empieza. */
const franjaDe = (hora: HoraDelTipo): Franja => (hora.franja === "NOCHE" ? "NOCHE" : "DIA");

const precioMinimo = (horas: HoraDelTipo[]) => horas.map((h) => h.precio).sort((a, b) => Number(a) - Number(b))[0];

/** De día y de noche, cada una con su precio más bajo; solo si el día tiene las dos. */
function SelectorDeFranja({ horas, vista, alElegir }: { horas: HoraDelTipo[]; vista: Franja; alElegir: (franja: Franja) => void }) {
  const franjas = (["DIA", "NOCHE"] as const).filter((f) => horas.some((h) => franjaDe(h) === f));
  if (franjas.length < 2) return null;
  return (
    <div role="group" aria-label="Franja" className="mx-1 mt-1 mb-2 flex gap-1 rounded-2xl bg-[#e3e9dd] p-1">
      {franjas.map((franja) => (
        <button key={franja} type="button" aria-pressed={vista === franja} onClick={() => alElegir(franja)} className="selector-de-tipo text-sm">
          {franja === "DIA" ? "De día" : "De noche"} · desde {enSoles(precioMinimo(horas.filter((h) => franjaDe(h) === franja)))}
        </button>
      ))}
    </div>
  );
}

/**
 * Las horas de inicio del día con su precio y cuántas canchas quedan libres, separadas en
 * de día y de noche para no tener que bajar tanto; se abre la franja de la hora elegida.
 */
export function ListaDeHoras({ horas, elegida, inicioDeLaNoche, alElegir }: ListaDeHorasProps) {
  const [franjaElegida, setFranjaElegida] = useState<Franja>();
  const horaElegida = horas.find((h) => h.desde === elegida);
  const vista = franjaElegida ?? (horaElegida ? franjaDe(horaElegida) : franjaDe(horas[0]));
  const visibles = horas.filter((h) => franjaDe(h) === vista);
  return (
    <>
      <SelectorDeFranja horas={horas} vista={vista} alElegir={setFranjaElegida} />
      <div role="group" aria-label="Hora de inicio" className="flex flex-col gap-0.5">
        {visibles.map((hora, indice) => (
          <Fragment key={hora.desde}>
            {hora.franja !== visibles[indice - 1]?.franja && (
              <p className="px-3 pt-3 pb-1 text-xs font-bold text-botella">{textoDeLaFranja(hora.franja, inicioDeLaNoche)}</p>
            )}
            <button
              type="button"
              aria-pressed={hora.desde === elegida}
              aria-label={`${hora.desde} a ${hora.hasta} · ${enSoles(hora.precio)} · ${libresEnPalabras(hora)}`}
              disabled={hora.libres === 0}
              onClick={() => alElegir(hora.desde)}
              className="hora-de-inicio"
            >
              <span className="font-titular text-[1.75rem] leading-none font-extrabold tabular-nums">{hora.desde}</span>
              <BarraDeLibres hora={hora} />
              <span className="font-bold whitespace-nowrap tabular-nums">{enSoles(hora.precio)}</span>
              <span className="hora-de-inicio__detalle">
                <span>{hora.libres === 0 ? "Sin canchas libres" : `${hora.libres} de ${hora.total} libres`}</span>
                {hora.corto && <span>Turno corto, hasta las {hora.hasta}</span>}
                <span className="tabular-nums">{hora.adelanto ? `Adelanto ${enSoles(hora.adelanto)}` : "Adelanto por definir"}</span>
              </span>
            </button>
          </Fragment>
        ))}
      </div>
    </>
  );
}
