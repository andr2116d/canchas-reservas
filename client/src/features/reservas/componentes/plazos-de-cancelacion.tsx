import type { CSSProperties } from "react";
import { TARJETA } from "@/compartido/ui/estilos";
import { enSoles } from "@/compartido/ui/textos-del-local";
import type { PlazoDeCancelacion } from "../servicios/reservas";
import { devolucionDelAdelanto } from "@/compartido/dinero/redondeo";
import { textoDelPlazo } from "../utilidades/textos-de-la-reserva";

/** Si un plazo devuelve todo el adelanto, una parte o nada: cambia el color de su tramo. */
const cuantoVuelve = (porcentaje: number) => (porcentaje === 100 ? "todo" : porcentaje > 0 ? "parte" : "nada");

/**
 * La regla de cancelación del turno como una línea de tiempo: en cada plazo, cuánto vuelve del
 * adelanto en soles, hasta cuándo y qué se devuelve. Se ve antes de comprometerse.
 */
export function PlazosDeCancelacion({ plazos, adelanto, nota }: { plazos: PlazoDeCancelacion[]; adelanto: string; nota: string }) {
  return (
    <section aria-labelledby="titulo-plazos" className={`${TARJETA} contenedor-de-plazos`}>
      <h2 id="titulo-plazos" className="font-titular text-3xl font-black text-cancha">Si cancelas</h2>
      <p className="mt-1 text-sm text-grava">{nota}</p>
      <ol className="plazos-de-cancelacion" style={{ "--plazos": plazos.length } as CSSProperties}>
        {plazos.map((plazo) => {
          const { cuando, que } = textoDelPlazo(plazo);
          return (
            <li key={plazo.hasta} data-vuelve={cuantoVuelve(plazo.porcentaje)}>
              <strong className="plazos-de-cancelacion__monto">{enSoles(devolucionDelAdelanto(adelanto, plazo.porcentaje))}</strong>
              <span className="font-bold">{cuando}</span>
              <span className="text-sm text-grava">{que}</span>
            </li>
          );
        })}
      </ol>
      <p className="mt-4 text-sm text-grava">
        Lo que pagues por encima del adelanto se devuelve siempre.{" "}
        <a href="/legal/cancelaciones" target="_blank" rel="noopener" className="font-bold text-botella underline underline-offset-2">
          Política completa
        </a>
      </p>
    </section>
  );
}
