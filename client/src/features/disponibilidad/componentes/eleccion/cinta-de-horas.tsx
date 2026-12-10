"use client";

import type { CSSProperties } from "react";
import { enSoles } from "@/compartido/ui/textos-del-local";
import { duraUnaHora } from "../../utilidades/duracion-del-turno";
import { franjaDe, precioMasBajo } from "../../utilidades/franjas-del-dia";
import type { BloqueDeHoras } from "../../utilidades/turnos-seguidos";

interface CintaDeHorasProps {
  horas: BloqueDeHoras[];
  elegida?: string;
  alElegir: (desde: string) => void;
}

const libresEnPalabras = ({ libres, total }: BloqueDeHoras) =>
  libres === 0 ? "sin canchas libres" : `${libres} de ${total} ${total === 1 ? "cancha libre" : "canchas libres"}`;

const FRANJAS = [{ tipo: "DIA", nombre: "De día" }, { tipo: "NOCHE", nombre: "De noche" }] as const;

function etiquetaDeHora(hora: BloqueDeHoras): string {
  if (!hora.caben) return `${hora.desde} · no alcanza para ${hora.turnos} turnos seguidos hasta el cierre`;
  return `${hora.desde} a ${hora.hasta} · ${enSoles(hora.precio)} · ${libresEnPalabras(hora)}${hora.franja === "MIXTA" ? " · termina de noche" : ""}`;
}

function Hora({ hora, elegida, precioDeLaFranja, alElegir }: {
  hora: BloqueDeHoras; elegida?: string; precioDeLaFranja: string; alElegir: CintaDeHorasProps["alElegir"];
}) {
  const disponible = hora.caben && hora.libres > 0;
  const cruzaALaNoche = hora.caben && hora.franja === "MIXTA";
  const mostrarFin = hora.caben && (!duraUnaHora(hora) || hora.turnos > 1);
  return (
    <button
      type="button"
      aria-pressed={hora.desde === elegida}
      aria-label={etiquetaDeHora(hora)}
      disabled={!disponible}
      onClick={() => alElegir(hora.desde)}
      style={{ "--libres": hora.libres / Math.max(hora.total, 1) } as CSSProperties}
      className="cinta-de-horas__hora"
    >
      <strong className="cinta-de-horas__desde">{hora.desde}</strong>
      {mostrarFin && <span>a {hora.hasta}{hora.corto ? " · corto" : ""}</span>}
      {cruzaALaNoche && <span>Termina de noche</span>}
      <span>{!hora.caben ? "No alcanza" : disponible ? `${hora.libres} ${hora.libres === 1 ? "libre" : "libres"}` : "Llena"}</span>
      {hora.caben && hora.precio !== precioDeLaFranja && <span>{enSoles(hora.precio)}</span>}
      <span aria-hidden="true" className="cinta-de-horas__nivel" />
    </button>
  );
}

/** Horas de inicio por franja, con la disponibilidad y el precio de cada turno o bloque. */
export function CintaDeHoras({ horas, elegida, alElegir }: CintaDeHorasProps) {
  const conRango = horas.some((hora) => hora.turnos > 1 || !duraUnaHora(hora));
  return (
    <div role="group" aria-label="Hora de inicio" className="cinta-de-horas">
      {FRANJAS.map(({ tipo, nombre }) => {
        const deLaFranja = horas.filter((hora) => franjaDe(hora) === tipo);
        if (deLaFranja.length === 0) return null;
        const conEspacio = deLaFranja.filter((hora) => hora.caben);
        const referencia = conEspacio.length > 0 ? conEspacio : deLaFranja;
        const precio = precioMasBajo(referencia);
        const variable = referencia.some((hora) => hora.precio !== precio);
        return (
          <div role="group" aria-label={nombre} className="cinta-de-horas__franja" key={tipo}>
            <div className="cinta-de-horas__encabezado">
              <h3>{nombre}</h3>
              {conEspacio.length > 0 && <span>{variable ? "Desde " : ""}{enSoles(precio)}</span>}
            </div>
            <div className={`cinta-de-horas__rejilla${conRango ? " cinta-de-horas__rejilla--bloque" : ""}`}>
              {deLaFranja.map((hora) => <Hora key={hora.desde} hora={hora} elegida={elegida} precioDeLaFranja={precio} alElegir={alElegir} />)}
            </div>
          </div>
        );
      })}
    </div>
  );
}
