"use client";

import { NOMBRE_DEL_TIPO, type TipoDeCancha } from "@/compartido/canchas/tipo-de-cancha";
import type { TipoDelMapa } from "../../servicios/disponibilidad";
import { canchasALaHora } from "../../utilidades/turnos-por-hora";
import { usePartido } from "../partido/contexto-del-partido";

/** Cuántas libres tiene un tamaño a la hora que se mira; sin precio lo dice. */
function libresDe(tipo: TipoDelMapa, desde: string | undefined): string {
  if (tipo.estado === "SIN_TARIFA") return "sin precio";
  const libres = desde ? canchasALaHora(tipo, desde).filter((c) => c.estado === "DISPONIBLE").length : undefined;
  if (libres === undefined) return `${tipo.canchas.length} canchas`;
  return libres === 1 ? "1 libre" : `${libres} libres`;
}

/** Qué tamaño se mira en la maqueta, con sus libres a esa hora; es la misma elección del panel de la foto. */
export function SelectorDeTamano({ tipos, elegido, desde }: { tipos: TipoDelMapa[]; elegido: TipoDeCancha; desde?: string }) {
  const { elegirTipo } = usePartido();
  if (tipos.length < 2) return null;
  return (
    <div role="group" aria-label="Tamaño de cancha" className="vidrio-del-plano selector-de-tamano">
      {tipos.map((t) => {
        const libres = libresDe(t, desde);
        return (
          <button key={t.tipo} type="button" aria-pressed={t.tipo === elegido} aria-label={`${NOMBRE_DEL_TIPO[t.tipo]}, ${libres}`} onClick={() => elegirTipo(t.tipo)}>
            {NOMBRE_DEL_TIPO[t.tipo]} <span className="selector-de-tamano__libres">{libres}</span>
          </button>
        );
      })}
    </div>
  );
}
