"use client";

import type { CSSProperties } from "react";
import { enSoles } from "@/compartido/ui/textos-del-local";
import { duraUnaHora } from "../../utilidades/duracion-del-turno";
import { franjaDe, precioMasBajo } from "../../utilidades/franjas-del-dia";
import type { HoraDelTipo } from "../../utilidades/turnos-por-hora";

interface CintaDeHorasProps {
  horas: HoraDelTipo[];
  elegida?: string;
  alElegir: (desde: string) => void;
}

const libresEnPalabras = ({ libres, total }: HoraDelTipo) =>
  libres === 0 ? "sin canchas libres" : `${libres} de ${total} ${total === 1 ? "cancha libre" : "canchas libres"}`;

const FRANJAS = [{ tipo: "DIA", nombre: "De día" }, { tipo: "NOCHE", nombre: "De noche" }] as const;

function Hora({ hora, elegida, precioDeLaFranja, alElegir }: {
  hora: HoraDelTipo; elegida?: string; precioDeLaFranja: string; alElegir: CintaDeHorasProps["alElegir"];
}) {
  const disponible = hora.libres > 0;
  const cruzaALaNoche = hora.franja === "MIXTA";
  return (
    <button
      type="button"
      aria-pressed={hora.desde === elegida}
      aria-label={`${hora.desde} a ${hora.hasta} · ${enSoles(hora.precio)} · ${libresEnPalabras(hora)}${cruzaALaNoche ? " · termina de noche" : ""}`}
      disabled={!disponible}
      onClick={() => alElegir(hora.desde)}
      style={{ "--libres": hora.libres / Math.max(hora.total, 1) } as CSSProperties}
      className="cinta-de-horas__hora"
    >
      <strong className="cinta-de-horas__desde">{hora.desde}</strong>
      {!duraUnaHora(hora) && <span>a {hora.hasta}{hora.corto ? " · corto" : ""}</span>}
      {cruzaALaNoche && <span>Termina de noche</span>}
      <span>{disponible ? `${hora.libres} ${hora.libres === 1 ? "libre" : "libres"}` : "Llena"}</span>
      {hora.precio !== precioDeLaFranja && <span>{enSoles(hora.precio)}</span>}
      <span aria-hidden="true" className="cinta-de-horas__nivel" />
    </button>
  );
}

/** Horas de inicio por franja, con la disponibilidad y el precio de cada turno. */
export function CintaDeHoras({ horas, elegida, alElegir }: CintaDeHorasProps) {
  return (
    <div role="group" aria-label="Hora de inicio" className="cinta-de-horas">
      {FRANJAS.map(({ tipo, nombre }) => {
        const deLaFranja = horas.filter((hora) => franjaDe(hora) === tipo);
        if (deLaFranja.length === 0) return null;
        const precio = precioMasBajo(deLaFranja);
        const variable = deLaFranja.some((hora) => hora.precio !== precio);
        return (
          <div role="group" aria-label={nombre} className="cinta-de-horas__franja" key={tipo}>
            <div className="cinta-de-horas__encabezado">
              <h3>{nombre}</h3>
              <span>{variable ? "Desde " : ""}{enSoles(precio)}</span>
            </div>
            <div className="cinta-de-horas__rejilla">
              {deLaFranja.map((hora) => <Hora key={hora.desde} hora={hora} elegida={elegida} precioDeLaFranja={precio} alElegir={alElegir} />)}
            </div>
          </div>
        );
      })}
    </div>
  );
}
