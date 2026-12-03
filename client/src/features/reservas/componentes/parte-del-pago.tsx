import { LogoDeYape, LogosDeTarjetas } from "@/compartido/ui/medios-de-pago";
import { filtrarMonto } from "@/compartido/formulario/filtrar-monto";
import { enSoles } from "@/compartido/ui/textos-del-local";
import type { EleccionDelPago } from "../hooks/use-pago-en-linea";
import type { MedioEnLinea, ObjetivoDelPago, VistaDelPago } from "../servicios/pago.api";

const OPCION = "flex cursor-pointer flex-col rounded-lg px-3 py-2.5 text-sm font-semibold text-grava transition-colors has-checked:bg-papel has-checked:text-botella has-checked:shadow-sm has-focus-visible:outline-2 has-focus-visible:outline-botella";
const GRUPO = "grid grid-cols-2 gap-1 rounded-xl bg-linea/60 p-1";
const MEDIOS: Record<MedioEnLinea, string> = { TARJETA: "Tarjeta", YAPE: "Yape" };

interface ParteDelPagoProps {
  vista: VistaDelPago;
  eleccion: EleccionDelPago;
  monto: string;
  fijo: boolean;
  error?: string;
  alCambiar: (cambios: Partial<EleccionDelPago>) => void;
}

function Objetivo({ vista, objetivo, alCambiar }: { vista: VistaDelPago; objetivo: ObjetivoDelPago; alCambiar: ParteDelPagoProps["alCambiar"] }) {
  const opciones: { valor: ObjetivoDelPago; texto: string; detalle: string }[] = [
    { valor: "ADELANTO", texto: `Adelanto · ${enSoles(vista.falta.ADELANTO)}`, detalle: "El resto lo pagas en el local." },
    { valor: "TOTAL", texto: `Total · ${enSoles(vista.falta.TOTAL)}`, detalle: "No pagas nada en el local." },
  ];
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-sm font-semibold text-tinta">¿Cuánto pagas?</legend>
      <div className={GRUPO}>
        {opciones.map(({ valor, texto, detalle }) => (
          <label key={valor} className={OPCION}>
            <input type="radio" name="objetivo" value={valor} checked={objetivo === valor} onChange={() => alCambiar({ objetivo: valor })} className="sr-only" />
            <span>{texto}</span>
            <span className="text-xs font-normal">{detalle}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Qué se paga (adelanto o total), el monto de esta parte y el medio: tarjeta o Yape. */
export function ParteDelPago({ vista, eleccion, monto, fijo, error, alCambiar }: ParteDelPagoProps) {
  const restantes = vista.maximoDeCobros - vista.cobrosAprobados;
  return (
    <div className="flex flex-col gap-4">
      <Objetivo vista={vista} objetivo={eleccion.objetivo} alCambiar={alCambiar} />
      {vista.credito !== "0.00" && <p className="text-sm">{`Usamos primero tu crédito: ${enSoles(vista.credito)}.`}</p>}
      <p className="text-sm text-grava">
        {fijo ? "Este es tu último pago: completa lo que falta." : `Puedes pagar en partes, con tarjeta o Yape: te quedan ${restantes} pagos.`}
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="monto-de-la-parte" className="text-sm font-semibold text-tinta">Monto de este pago</label>
          <div className="relative">
            <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3 flex items-center font-semibold text-grava">S/</span>
            <input
              id="monto-de-la-parte"
              inputMode="decimal"
              value={monto}
              readOnly={fijo}
              onChange={(evento) => alCambiar({ monto: filtrarMonto(evento.currentTarget.value) })}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "monto-de-la-parte-error" : undefined}
              className="w-full rounded-lg border border-linea bg-papel py-2.5 pr-3.5 pl-9 text-base tabular-nums outline-none focus-visible:border-botella focus-visible:ring-3 focus-visible:ring-botella/25 aria-invalid:border-error read-only:bg-linea/40"
            />
          </div>
          <p id="monto-de-la-parte-error" aria-live="polite" className="text-sm font-medium text-error empty:hidden">{error}</p>
        </div>
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-sm font-semibold text-tinta">Medio de pago</legend>
          <div className={GRUPO}>
            {(Object.keys(MEDIOS) as MedioEnLinea[]).map((medio) => (
              <label key={medio} className={`${OPCION} items-center justify-center gap-1.5`}>
                <input type="radio" name="medio" value={medio} checked={eleccion.medio === medio} onChange={() => alCambiar({ medio })} className="sr-only" />
                {medio === "TARJETA" ? <>{MEDIOS[medio]}<LogosDeTarjetas /></> : <LogoDeYape />}
              </label>
            ))}
          </div>
        </fieldset>
      </div>
    </div>
  );
}
