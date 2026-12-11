import type { CSSProperties } from "react";
import { TARJETA } from "@/compartido/ui/estilos";
import { enSoles } from "@/compartido/ui/textos-del-local";
import type { PlazoDeCancelacion, TurnoDelResumen } from "../servicios/reservas";
import { devolucionDelAdelanto } from "@/compartido/dinero/redondeo";
import { textoDelPlazo } from "../utilidades/textos-de-la-reserva";

/** Si un plazo devuelve todo el adelanto, una parte o nada: cambia el color de su tramo. */
const cuantoVuelve = (porcentaje: number) => (porcentaje === 100 ? "todo" : porcentaje > 0 ? "parte" : "nada");

interface PlazosDeCancelacionProps {
  plazos: PlazoDeCancelacion[];
  adelanto: string;
  nota: string;
  /** Cuando hay más de un turno, la regla se mide por separado para cada hora. */
  turnos?: TurnoDelResumen[];
  /** Sin cuenta no se ofrece crédito: la devolución vuelve al medio con que se pagó. */
  sinCredito?: boolean;
}

/**
 * La regla de cancelación del turno como una línea de tiempo: en cada plazo, cuánto vuelve del
 * adelanto en soles, hasta cuándo y qué se devuelve. Con varios turnos explica que rige hora por hora.
 */
export function PlazosDeCancelacion({ plazos, adelanto, nota, turnos, sinCredito = false }: PlazosDeCancelacionProps) {
  const varios = Boolean(turnos && turnos.length > 1);
  return (
    <section aria-labelledby="titulo-plazos" className={`${TARJETA} contenedor-de-plazos`}>
      <h2 id="titulo-plazos" className="font-titular text-3xl font-black text-cancha">Si cancelas</h2>
      <p className="mt-1 text-sm text-grava">{nota}</p>
      {varios && (
        <p className="mt-2 rounded-xl bg-tiza px-3 py-2 text-sm text-cancha">
          Con varios turnos, <strong>cada turno sigue esta regla según cuánto falte para su propio inicio</strong>. Las fechas de abajo muestran el límite del primero (desde las {turnos![0].desde}); las horas siguientes conservan su plazo hasta más tarde.
        </p>
      )}
      <ol className="plazos-de-cancelacion" style={{ "--plazos": plazos.length } as CSSProperties}>
        {plazos.map((plazo) => {
          const { cuando, que } = textoDelPlazo(sinCredito ? { ...plazo, ofreceCredito: false } : plazo);
          const monto = enSoles(devolucionDelAdelanto(adelanto, plazo.porcentaje));
          return (
            <li key={plazo.hasta} data-vuelve={cuantoVuelve(plazo.porcentaje)}>
              <strong className="plazos-de-cancelacion__monto">{varios ? `${plazo.porcentaje} %` : monto}</strong>
              <span className="font-bold">{varios ? `${cuando} (1.er turno)` : cuando}</span>
              <span className="text-sm text-grava">
                {varios && plazo.porcentaje > 0 ? `${que} (hasta ${monto} si todos entran en este plazo)` : que}
              </span>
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
