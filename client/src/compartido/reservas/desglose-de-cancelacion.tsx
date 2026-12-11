import { horaEnLima } from "@/compartido/ui/fecha-en-lima";
import { enSoles } from "@/compartido/ui/textos-del-local";
import type { FormaDeRecibir, PrevisionDeCancelacion, TurnoDeLaPrevision } from "./cancelacion";
import { ElegirElResto, LineasASusMedios, type Voz } from "./devolucion-a-sus-medios";
import type { EleccionDeDevolucion } from "./eleccion-de-devolucion";

/** Lo que cambia según a quién se le habla: al jugador de tú; al personal, del cliente. */
const TEXTOS: Record<Voz, {
  pago: (monto: string) => string;
  sinPago: string;
  cancela: string;
  pregunta: string;
  plazo: string;
  formas: Record<FormaDeRecibir, { titulo: string; detalle: string }>;
}> = {
  jugador: {
    pago: (monto) => `Pagaste ${monto}.`,
    sinPago: "No pagaste nada: la reserva se cancela sin cobros ni devoluciones.",
    cancela: "Cancelas ",
    pregunta: "¿Cómo quieres recibirlo?",
    plazo: "La devolución se hace en un máximo de 15 días hábiles. Cuánto tarda en verse en tu cuenta depende de tu banco.",
    formas: {
      A_SUS_MEDIOS: { titulo: "A los medios con que pagaste", detalle: "La tarjeta y el Yape vuelven solos." },
      DINERO: { titulo: "Todo en recepción", detalle: "En efectivo, Yape o Plin. Lleva tu documento de identidad." },
      CREDITO: { titulo: "Todo como crédito", detalle: "No vence. Lo usas al pagar el adelanto de otra reserva." },
    },
  },
  personal: {
    pago: (monto) => `El cliente pagó ${monto}.`,
    sinPago: "El cliente no pagó nada: la reserva se cancela sin cobros ni devoluciones.",
    cancela: "",
    pregunta: "¿Cómo lo recibe el cliente?",
    plazo: "La devolución se hace en un máximo de 15 días hábiles. Cuánto tarda en verse en su cuenta depende de su banco.",
    formas: {
      A_SUS_MEDIOS: { titulo: "A los medios con que pagó", detalle: "La tarjeta y el Yape vuelven solos." },
      DINERO: { titulo: "Todo en recepción", detalle: "En efectivo, Yape o Plin. Pide su documento de identidad." },
      CREDITO: { titulo: "Todo como crédito", detalle: "No vence. Lo usa al pagar el adelanto de otra reserva." },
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

/** «5 h 30 min», «45 min» o «2 h». */
function anticipacion(minutos: number): string {
  const [horas, resto] = [Math.floor(minutos / 60), minutos % 60];
  return [horas > 0 && `${horas} h`, resto > 0 && `${resto} min`].filter(Boolean).join(" ") || "0 min";
}

/** Una hora en una frase: cuánto faltaba para su inicio y qué devuelve o retiene de su parte. */
function textoDeLaHora(turno: TurnoDeLaPrevision): string {
  const cuando = ` · faltan ${anticipacion(turno.minutosDeAnticipacion)}`;
  if (turno.devolucion === "0.00") return `${cuando}: se retiene ${enSoles(turno.retenido)}`;
  const devuelve = `se devuelve el ${turno.porcentaje} %, ${enSoles(turno.devolucion)}`;
  return turno.retenido === "0.00" ? `${cuando}: ${devuelve}` : `${cuando}: ${devuelve}; se retiene ${enSoles(turno.retenido)}`;
}

/** Con varios turnos, cada hora sigue la regla según cuánto falta para su inicio. */
function PorHora({ prevision }: { prevision: PrevisionDeCancelacion }) {
  return (
    <>
      <ul aria-label="Lo que pasa con cada hora" className="grid gap-1 rounded-xl border border-linea px-4 py-3">
        {prevision.turnos.map((turno) => (
          <li key={turno.inicio}>
            <b className="font-bold tabular-nums">{horaEnLima(turno.inicio)}</b>
            {textoDeLaHora(turno)}
          </li>
        ))}
      </ul>
      {prevision.excedente !== "0.00" && <p>{`Lo pagado de más (${enSoles(prevision.excedente)}) se devuelve.`}</p>}
    </>
  );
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
  eleccion: EleccionDeDevolucion;
  alElegir: (eleccion: EleccionDeDevolucion) => void;
  voz?: Voz;
  porFalla?: boolean;
}

interface FormasProps extends Omit<DesgloseProps, "porFalla"> {
  voz: Voz;
}

/** Las formas de recibir la devolución; a los medios, cuánto vuelve a cada uno y qué hacer con el resto. */
function ElegirLaForma({ prevision, eleccion, alElegir, voz }: FormasProps) {
  const textos = TEXTOS[voz];
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 font-bold text-tinta">{textos.pregunta}</legend>
      {prevision.formas.map((opcion) => (
        <label key={opcion} className="flex cursor-pointer gap-3 rounded-xl border border-linea bg-papel px-4 py-3 has-checked:border-botella">
          <input type="radio" name="forma-de-devolucion" value={opcion} checked={eleccion.forma === opcion} onChange={() => alElegir({ ...eleccion, forma: opcion })} className="mt-1 accent-botella" />
          <span>
            <span className="block font-bold text-tinta">{textos.formas[opcion].titulo}</span>
            <span className="text-grava">{textos.formas[opcion].detalle}</span>
            {opcion === "A_SUS_MEDIOS" && prevision.aSusMedios && <LineasASusMedios lineas={prevision.aSusMedios} voz={voz} />}
          </span>
        </label>
      ))}
      {eleccion.forma === "A_SUS_MEDIOS" && (
        <ElegirElResto prevision={prevision} restoEn={eleccion.restoEn} alElegir={(restoEn) => alElegir({ ...eleccion, restoEn })} voz={voz} />
      )}
    </fieldset>
  );
}

/** Lo pagado, el rango que aplica, lo que se devuelve y se retiene y cómo recibirlo. */
export function DesgloseDeCancelacion({ prevision, eleccion, alElegir, voz = "jugador", porFalla = false }: DesgloseProps) {
  const sinPago = prevision.pagado === "0.00";
  const porHora = !sinPago && !porFalla && prevision.turnos.length > 1;
  const textos = TEXTOS[voz];
  const regla = porHora ? "Cada hora sigue la regla según cuánto falta para su inicio:" : textoDelRango(prevision, voz, porFalla);
  return (
    <div className="flex flex-col gap-4 text-sm">
      <p>{sinPago ? textos.sinPago : `${textos.pago(enSoles(prevision.pagado))} ${regla}`}</p>
      {porHora && <PorHora prevision={prevision} />}
      {!sinPago && (
        <dl className="grid gap-1.5 rounded-xl bg-tiza px-4 py-3">
          <Fila concepto="Se devuelve" monto={prevision.totalADevolver} />
          <Fila concepto="Se retiene" monto={prevision.retenido} />
        </dl>
      )}
      {prevision.formas.length > 1 && <ElegirLaForma prevision={prevision} eleccion={eleccion} alElegir={alElegir} voz={voz} />}
      {prevision.formas.length === 1 && prevision.formas[0] === "A_SUS_MEDIOS" && prevision.aSusMedios && (
        <div className="rounded-xl border border-linea bg-papel px-4 py-3">
          <p className="font-bold text-tinta">{textos.formas.A_SUS_MEDIOS.titulo}</p>
          <p className="text-grava">{textos.formas.A_SUS_MEDIOS.detalle}</p>
          <LineasASusMedios lineas={prevision.aSusMedios} voz={voz} />
        </div>
      )}
      {prevision.totalADevolver !== "0.00" && (
        <p className="text-xs text-grava">{textos.plazo}</p>
      )}
    </div>
  );
}
