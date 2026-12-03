import { enSoles } from "@/compartido/ui/textos-del-local";
import type { FormaDeDevolucion, PrevisionDeCancelacion } from "./cancelacion";

type Voz = "jugador" | "personal";

/** Lo que cambia según a quién se le habla: al jugador de tú; al personal, del cliente. */
const TEXTOS: Record<Voz, {
  pago: (monto: string) => string;
  sinPago: string;
  cancela: string;
  pregunta: string;
  plazo: string;
  formas: Record<FormaDeDevolucion, { titulo: string; detalle: string }>;
}> = {
  jugador: {
    pago: (monto) => `Pagaste ${monto}.`,
    sinPago: "No pagaste nada: la reserva se cancela sin cobros ni devoluciones.",
    cancela: "Cancelas ",
    pregunta: "¿Cómo quieres recibirlo?",
    plazo: "La devolución se hace en un máximo de 15 días hábiles. Cuánto tarda en verse en tu cuenta depende de tu banco.",
    formas: {
      DINERO: { titulo: "Devolución en dinero", detalle: "Por el mismo medio con que pagaste, cuando es posible." },
      CREDITO: { titulo: "Crédito para otra reserva", detalle: "No vence. Lo usas al pagar el adelanto de otra reserva." },
    },
  },
  personal: {
    pago: (monto) => `El cliente pagó ${monto}.`,
    sinPago: "El cliente no pagó nada: la reserva se cancela sin cobros ni devoluciones.",
    cancela: "",
    pregunta: "¿Cómo lo recibe el cliente?",
    plazo: "La devolución se hace en un máximo de 15 días hábiles. Cuánto tarda en verse en su cuenta depende de su banco.",
    formas: {
      DINERO: { titulo: "Devolución en dinero", detalle: "Por el mismo medio con que pagó, cuando es posible." },
      CREDITO: { titulo: "Crédito para otra reserva", detalle: "No vence. Lo usa al pagar el adelanto de otra reserva." },
    },
  },
};

const conMayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

/** Qué rango de la regla aplica, dicho en una frase; por una falla del local, todo. */
function textoDelRango({ desdeHoras, porcentaje, totalADevolver, excedente }: PrevisionDeCancelacion, voz: Voz, porFalla: boolean): string {
  if (porFalla) return "Por una falla del local se devuelve el 100 % de lo pagado.";
  if (porcentaje > 0) {
    const cuando = desdeHoras > 0 ? `con ${desdeHoras} h o más de anticipación` : "antes del turno";
    return conMayuscula(`${TEXTOS[voz].cancela}${cuando}: se devuelve el ${porcentaje} % del adelanto.`);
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
  voz?: Voz;
  porFalla?: boolean;
}

/** Lo pagado, el rango que aplica, lo que se devuelve y se retiene y, si se puede, dinero o crédito. */
export function DesgloseDeCancelacion({ prevision, forma, alElegir, voz = "jugador", porFalla = false }: DesgloseProps) {
  const sinPago = prevision.pagado === "0.00";
  const textos = TEXTOS[voz];
  return (
    <div className="flex flex-col gap-4 text-sm">
      <p>{sinPago ? textos.sinPago : `${textos.pago(enSoles(prevision.pagado))} ${textoDelRango(prevision, voz, porFalla)}`}</p>
      {!sinPago && (
        <dl className="grid gap-1.5 rounded-xl bg-tiza px-4 py-3">
          <Fila concepto="Se devuelve" monto={prevision.totalADevolver} />
          <Fila concepto="Se retiene" monto={prevision.retenido} />
        </dl>
      )}
      {prevision.formas.length > 1 && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 font-bold text-tinta">{textos.pregunta}</legend>
          {prevision.formas.map((opcion) => (
            <label key={opcion} className="flex cursor-pointer gap-3 rounded-xl border border-linea bg-papel px-4 py-3 has-checked:border-botella">
              <input type="radio" name="forma-de-devolucion" value={opcion} checked={forma === opcion} onChange={() => alElegir(opcion)} className="mt-1 accent-botella" />
              <span>
                <span className="block font-bold text-tinta">{textos.formas[opcion].titulo}</span>
                <span className="text-grava">{textos.formas[opcion].detalle}</span>
              </span>
            </label>
          ))}
        </fieldset>
      )}
      {prevision.totalADevolver !== "0.00" && (
        <p className="text-xs text-grava">{textos.plazo}</p>
      )}
    </div>
  );
}
