import { enSoles } from "@/compartido/ui/textos-del-local";
import type { FormaDeDevolucion, LineaASuMedio } from "./cancelacion";
import { formasDelResto, type OpcionesDeMedios, quedaUnResto } from "./eleccion-de-devolucion";

export type Voz = "jugador" | "personal";

const LINEA: Record<LineaASuMedio["medio"], (monto: string, voz: Voz) => string> = {
  TARJETA: (monto) => `Tarjeta: ${monto}, vuelve sola`,
  YAPE: (monto) => `Yape: ${monto}, vuelve solo`,
  BILLETERA: (monto) => `Pagado con QR: ${monto}, no se devuelve al QR`,
  EN_EL_LOCAL: (monto) => `Pagado en el local: ${monto}, no vuelve solo`,
  CREDITO: (monto, voz) => `Pagado con crédito: ${monto}, vuelve solo a ${voz === "jugador" ? "tu" : "su"} crédito`,
};

const DEL_RESTO: Record<Voz, Record<FormaDeDevolucion, { titulo: string; detalle: string }>> = {
  jugador: {
    CREDITO: { titulo: "Como crédito", detalle: "No vence. Lo usas al pagar el adelanto de otra reserva." },
    DINERO: { titulo: "En recepción", detalle: "En efectivo, Yape o Plin. Lleva tu documento de identidad." },
  },
  personal: {
    CREDITO: { titulo: "Como crédito", detalle: "No vence. Lo usa al pagar el adelanto de otra reserva." },
    DINERO: { titulo: "En recepción", detalle: "En efectivo, Yape o Plin. Pide su documento de identidad." },
  },
};

/** Cuánto vuelve a cada medio; lo que no vuelve solo queda marcado. */
export function LineasASusMedios({ lineas, voz = "jugador" }: { lineas: LineaASuMedio[]; voz?: Voz }) {
  return (
    <ul className="mt-1 flex flex-col gap-0.5 text-grava">
      {lineas.map(({ medio, monto, vuelveSolo }) => (
        <li key={medio} className={vuelveSolo ? undefined : "font-semibold text-tinta"}>
          {LINEA[medio](enSoles(monto), voz)}
        </li>
      ))}
    </ul>
  );
}

/** Lo pagado con QR se nombra siempre, porque nunca vuelve al QR. */
function loQueNoVuelve(prevision: OpcionesDeMedios): string {
  const conQr = (prevision.aSusMedios ?? []).some(({ medio, vuelveSolo }) => medio === "BILLETERA" && !vuelveSolo);
  return conQr ? "lo pagado con QR" : "lo que no vuelve solo";
}

interface RestoProps {
  prevision: OpcionesDeMedios;
  restoEn?: FormaDeDevolucion;
  alElegir: (restoEn: FormaDeDevolucion) => void;
  voz: Voz;
}

/** A los medios: lo que no vuelve solo va como crédito o en recepción; si la regla no da crédito, en recepción. */
export function ElegirElResto({ prevision, restoEn, alElegir, voz }: RestoProps) {
  if (!quedaUnResto(prevision)) return null;
  const formas = formasDelResto(prevision);
  const que = loQueNoVuelve(prevision);
  if (formas.length === 1) {
    const { titulo, detalle } = DEL_RESTO[voz][formas[0]];
    return <p className="text-grava">{`${que.charAt(0).toUpperCase()}${que.slice(1)} se entrega ${titulo.toLowerCase()}. ${detalle}`}</p>;
  }
  return (
    <fieldset className="flex flex-col gap-2 rounded-xl bg-tiza px-4 py-3">
      <legend className="mb-1 font-bold text-tinta">{voz === "jugador" ? `¿Cómo recibes ${que}?` : `¿Cómo recibe el cliente ${que}?`}</legend>
      {formas.map((opcion) => (
        <label key={opcion} className="flex cursor-pointer gap-3">
          <input type="radio" name="resto-de-la-devolucion" value={opcion} checked={restoEn === opcion} onChange={() => alElegir(opcion)} className="mt-1 accent-botella" />
          <span>
            <span className="block font-bold text-tinta">{DEL_RESTO[voz][opcion].titulo}</span>
            <span className="text-grava">{DEL_RESTO[voz][opcion].detalle}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
