import { enSoles } from "@/compartido/ui/textos-del-local";
import type { PlazoDeCancelacion, TurnoDeMiReserva } from "../servicios/reservas";
import { devolucionDelAdelanto } from "@/compartido/dinero/redondeo";
import { momentoDelLocal } from "../utilidades/textos-de-la-reserva";

const ENLACE = "font-bold text-botella underline underline-offset-2";

const DOCUMENTOS = [
  { href: "/legal/terminos", texto: "Términos y condiciones" },
  { href: "/legal/cancelaciones", texto: "Cancelaciones y devoluciones" },
  { href: "/legal/privacidad", texto: "Privacidad" },
  { href: "/libro-de-reclamaciones", texto: "Libro de Reclamaciones" },
];

interface CondicionesDelPagoProps {
  adelanto: string;
  plazos: PlazoDeCancelacion[];
  turnos?: TurnoDeMiReserva[];
  aceptarTerminos: boolean;
  acepta: boolean;
  error?: string;
  alCambiar: (acepta: boolean) => void;
}

/** La regla de cancelación de la reserva en soles, los documentos que rigen y la casilla para aceptarla, sin marcar. */
export function CondicionesDelPago({ adelanto, plazos, turnos, aceptarTerminos, acepta, error, alCambiar }: CondicionesDelPagoProps) {
  return (
    <div className="flex flex-col gap-3 text-sm">
      <div>
        <p className="font-bold">Si cancelas después de pagar</p>
        <ul className="mt-1 text-grava">
          {plazos.map(({ hasta, porcentaje }) => (
            <li key={hasta}>{`Hasta el ${momentoDelLocal(hasta)}: ${porcentaje === 0 ? "el adelanto no se devuelve" : `se devuelven ${enSoles(devolucionDelAdelanto(adelanto, porcentaje))} del adelanto`}.`}</li>
          ))}
          {turnos && turnos.length > 1 && (
            <li>Con varios turnos, cada hora sigue la regla según su propia hora de inicio.</li>
          )}
          <li>Lo que pagues por encima del adelanto se devuelve siempre.</li>
        </ul>
      </div>
      <p className="flex flex-wrap gap-x-4 gap-y-1">
        {DOCUMENTOS.map(({ href, texto }) => (
          <a key={href} href={href} target="_blank" rel="noopener" className={ENLACE}>{texto}</a>
        ))}
      </p>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-linea bg-papel px-3.5 py-2">
        <input
          type="checkbox"
          checked={acepta}
          onChange={(evento) => alCambiar(evento.currentTarget.checked)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "acepta-condiciones-error" : undefined}
          className="size-5 shrink-0 accent-botella focus-visible:outline-2 focus-visible:outline-botella"
        />
        <span>
          {aceptarTerminos ? "Acepto la regla de cancelación de esta reserva y los términos actualizados." : "Acepto la regla de cancelación de esta reserva."}
          <span aria-hidden="true" className="ml-0.5 text-error">*</span>
        </span>
      </label>
      <p id="acepta-condiciones-error" aria-live="polite" className="font-medium text-error empty:hidden">{error}</p>
    </div>
  );
}
