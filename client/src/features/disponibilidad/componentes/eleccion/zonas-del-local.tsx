"use client";

import type { Caracteristica } from "@/compartido/canchas/caracteristicas";
import type { EstadoDelTurno } from "../../servicios/disponibilidad";
import { TEXTO_DEL_ESTADO } from "../../utilidades/textos-del-mapa";
import type { CanchaEnBloque } from "../../utilidades/turnos-seguidos";

interface ZonasDelLocalProps {
  desde: string;
  canchas: CanchaEnBloque[];
  elegidaId?: number;
  caracteristicas: Partial<Record<number, Caracteristica[]>>;
  alElegir: (canchaId: number) => void;
}

const libres = (canchas: CanchaEnBloque[]) => canchas.filter((c) => c.estado === "DISPONIBLE").length;

const MOTIVO_POSTERIOR: Partial<Record<EstadoDelTurno, string>> = {
  OCUPADO: "Ocupada",
  PENDIENTE: "Pendiente",
  MANTENIMIENTO: "Mantenimiento",
  SIN_LUZ: "Sin luz",
};

function estadoVisible({ estado, bloqueadaDesde }: Pick<CanchaEnBloque, "estado" | "bloqueadaDesde">): string {
  if (!bloqueadaDesde) return TEXTO_DEL_ESTADO[estado];
  const motivo = MOTIVO_POSTERIOR[estado] ?? TEXTO_DEL_ESTADO[estado];
  return `${motivo} a las ${bloqueadaDesde}`;
}

/**
 * Las canchas del tamaño a esa hora como en el local, desde arriba: techadas y al aire libre, cada
 * una con su número. Se ven todas, libres o no, y solo las libres se tocan.
 */
export function ZonasDelLocal({ desde, canchas, elegidaId, caracteristicas, alElegir }: ZonasDelLocalProps) {
  const techada = (item: CanchaEnBloque) => Boolean(caracteristicas[item.cancha.id]?.includes("TECHADA"));
  const zonas = [
    { nombre: "Techadas", canchas: canchas.filter(techada) },
    { nombre: "Al aire libre", canchas: canchas.filter((item) => !techada(item)) },
  ].filter((zona) => zona.canchas.length > 0);
  return (
    <div role="group" aria-label={`Canchas a las ${desde}`} className="zonas-del-local">
      {zonas.map((zona) => (
        <div key={zona.nombre} role="group" aria-label={zona.nombre} className="zonas-del-local__zona">
          <p aria-hidden="true" className="zonas-del-local__nombre">{zona.nombre} · {libres(zona.canchas)} de {zona.canchas.length} libres</p>
          <div className="zonas-del-local__canchas">
            {zona.canchas.map((item) => {
              const { cancha, estado } = item;
              const etiqueta = estadoVisible(item);
              return (
                <button
                  key={cancha.id}
                  type="button"
                  aria-label={`${cancha.nombre}, ${etiqueta.toLowerCase()}`}
                  aria-pressed={cancha.id === elegidaId}
                  disabled={estado !== "DISPONIBLE"}
                  onClick={() => alElegir(cancha.id)}
                  data-estado={estado}
                  className="cancha-en-zona"
                >
                  <span aria-hidden="true" className="cancha-en-zona__dibujo" />
                  <span className="cancha-en-zona__datos">
                    <strong>{cancha.nombre}</strong>
                    <span>{etiqueta}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
