import { enSoles } from "@/compartido/ui/textos-del-local";
import type { FormaDeDevolucion, PrevisionDeCancelacion } from "../servicios/reservas";

const FORMAS: Record<FormaDeDevolucion, { titulo: string; detalle: string }> = {
  DINERO: { titulo: "Devolución en dinero", detalle: "Por el mismo medio con que pagaste, cuando es posible." },
  CREDITO: { titulo: "Crédito para otra reserva", detalle: "No vence. Lo usas al pagar el adelanto de otra reserva." },
};

/** Qué rango de la regla aplica, dicho en una frase. */
function textoDelRango({ desdeHoras, porcentaje, totalADevolver, excedente }: PrevisionDeCancelacion): string {
  if (porcentaje > 0) {
    const cuando = desdeHoras > 0 ? `con ${desdeHoras} h o más de anticipación` : "antes del turno";
    return `Cancelas ${cuando}: se devuelve el ${porcentaje} % del adelanto.`;
  }
  if (totalADevolver === "0.00") return "El adelanto se retiene: no hay nada que devolver.";
  return `El adelanto se retiene; lo pagado de más (${enSoles(excedente)}) se devuelve.`;
}

function Fila({ concepto, monto }: { concepto: string; monto: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-grava">{concepto}</dt>
      <dd className="font-bold tabular-nums">{enSoles(monto)}</dd>
    </div>
  );
}

interface DesgloseProps {
  prevision: PrevisionDeCancelacion;
  forma?: FormaDeDevolucion;
  alElegir: (forma: FormaDeDevolucion) => void;
}

/** Lo pagado, el rango que aplica, lo que se devuelve y se retiene y, si se puede, dinero o crédito. */
export function DesgloseDeCancelacion({ prevision, forma, alElegir }: DesgloseProps) {
  const sinPago = prevision.pagado === "0.00";
  return (
    <div className="flex flex-col gap-4 text-sm">
      <p>{sinPago ? "No pagaste nada: la reserva se cancela sin cobros ni devoluciones." : `Pagaste ${enSoles(prevision.pagado)}. ${textoDelRango(prevision)}`}</p>
      {!sinPago && (
        <dl className="grid gap-1.5 rounded-xl bg-tiza px-4 py-3">
          <Fila concepto="Se devuelve" monto={prevision.totalADevolver} />
          <Fila concepto="Se retiene" monto={prevision.retenido} />
        </dl>
      )}
      {prevision.formas.length > 1 && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 font-bold text-tinta">¿Cómo quieres recibirlo?</legend>
          {prevision.formas.map((opcion) => (
            <label key={opcion} className="flex cursor-pointer gap-3 rounded-xl border border-linea bg-papel px-4 py-3 has-checked:border-botella">
              <input type="radio" name="forma-de-devolucion" value={opcion} checked={forma === opcion} onChange={() => alElegir(opcion)} className="mt-1 accent-botella" />
              <span>
                <span className="block font-bold text-tinta">{FORMAS[opcion].titulo}</span>
                <span className="text-grava">{FORMAS[opcion].detalle}</span>
              </span>
            </label>
          ))}
        </fieldset>
      )}
      {prevision.totalADevolver !== "0.00" && (
        <p className="text-xs text-grava">La devolución se hace en un máximo de 15 días hábiles. Cuánto tarda en verse en tu cuenta depende de tu banco.</p>
      )}
    </div>
  );
}
