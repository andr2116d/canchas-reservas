import type { ReactNode } from "react";
import { filtrarMonto } from "@/compartido/formulario/filtrar-monto";
import { LogoDeQr, LogoDeYape, LogosDeTarjetas } from "@/compartido/ui/medios-de-pago";
import { enSoles } from "@/compartido/ui/textos-del-local";
import type { PlanElegido } from "../../hooks/use-pago-en-linea";
import type { MedioEnLinea, ObjetivoDelPago, VistaDelPago } from "../../servicios/pago.api";
import { ORDEN_DE_LOS_MEDIOS, type ParteDelPlan } from "../../utilidades/plan-de-pago";

const OPCION = "flex cursor-pointer flex-col rounded-lg px-3 py-2.5 text-sm font-semibold text-grava transition-colors has-checked:bg-papel has-checked:text-botella has-checked:shadow-sm has-focus-visible:outline-2 has-focus-visible:outline-botella";
const GRUPO = "grid gap-1 rounded-xl bg-linea/60 p-1";

export const NOMBRE_DEL_MEDIO: Record<MedioEnLinea, string> = { TARJETA: "tarjeta", YAPE: "Yape", BILLETERA: "QR" };
const LOGO: Record<MedioEnLinea, ReactNode> = { TARJETA: <>Tarjeta <LogosDeTarjetas /></>, YAPE: <LogoDeYape />, BILLETERA: <LogoDeQr /> };

interface PlanDelPagoProps {
  vista: VistaDelPago;
  plan: PlanElegido;
  partes: ParteDelPlan[];
  errores: Record<string, string>;
  alCambiar: (cambios: Partial<PlanElegido>) => void;
}

function Objetivo({ vista, objetivo, alCambiar }: { vista: VistaDelPago; objetivo: ObjetivoDelPago; alCambiar: PlanDelPagoProps["alCambiar"] }) {
  const opciones = [
    { valor: "ADELANTO" as const, texto: `Adelanto · ${enSoles(vista.falta.ADELANTO)}`, detalle: "El resto lo pagas en el local." },
    { valor: "TOTAL" as const, texto: `Total · ${enSoles(vista.falta.TOTAL)}`, detalle: "No pagas nada en el local." },
  ];
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-sm font-semibold text-tinta">¿Cuánto pagas?</legend>
      <div className={`${GRUPO} grid-cols-2`}>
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

function Medios({ plan, restantes, error, alCambiar }: { plan: PlanElegido; restantes: number; error?: string; alCambiar: PlanDelPagoProps["alCambiar"] }) {
  const alternar = (medio: MedioEnLinea) =>
    alCambiar({ medios: plan.medios.includes(medio) ? plan.medios.filter((otro) => otro !== medio) : [...plan.medios, medio] });
  return (
    <fieldset className="flex flex-col gap-1.5" aria-describedby="medios-del-pago-error">
      <legend className="mb-1.5 text-sm font-semibold text-tinta">¿Cómo pagas?</legend>
      <p className="text-xs text-grava">{restantes > 1 ? `Puedes combinar hasta ${restantes} medios: se cobran juntos con un solo botón.` : "Te queda un pago: elige un medio."}</p>
      <div className={`${GRUPO} grid-cols-3`}>
        {ORDEN_DE_LOS_MEDIOS.map((medio) => (
          <label key={medio} className={`${OPCION} items-center justify-center gap-1.5`}>
            <input type="checkbox" name="medios" value={medio} checked={plan.medios.includes(medio)} onChange={() => alternar(medio)} className="sr-only" />
            {LOGO[medio]}
          </label>
        ))}
      </div>
      <p id="medios-del-pago-error" aria-live="polite" className="text-sm font-medium text-error empty:hidden">{error}</p>
    </fieldset>
  );
}

function Monto({ parte, esLaUltima, error, alCambiar }: { parte: ParteDelPlan; esLaUltima: boolean; error?: string; alCambiar: (monto: string) => void }) {
  const id = `monto-con-${parte.medio.toLowerCase()}`;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-tinta">{`Con ${NOMBRE_DEL_MEDIO[parte.medio]}`}</label>
      <div className="relative">
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3 flex items-center font-semibold text-grava">S/</span>
        <input id={id} inputMode="decimal" value={parte.monto} readOnly={esLaUltima} onChange={(evento) => alCambiar(filtrarMonto(evento.currentTarget.value))} aria-invalid={Boolean(error)} aria-describedby={`${id}-ayuda ${id}-error`} className="w-full rounded-lg border border-linea bg-papel py-2.5 pr-3.5 pl-9 text-base tabular-nums outline-none focus-visible:border-botella focus-visible:ring-3 focus-visible:ring-botella/25 aria-invalid:border-error read-only:bg-linea/40" />
      </div>
      <p id={`${id}-ayuda`} className="text-xs text-grava empty:hidden">{esLaUltima ? "Completa lo que falta." : ""}</p>
      <p id={`${id}-error`} aria-live="polite" className="text-sm font-medium text-error empty:hidden">{error}</p>
    </div>
  );
}

/** Qué se paga (adelanto o total), con qué medios y cuánto con cada uno; el último completa lo que falta. */
export function PlanDelPago({ vista, plan, partes, errores, alCambiar }: PlanDelPagoProps) {
  const restantes = vista.maximoDeCobros - vista.cobrosAprobados;
  const sinCobro = vista.falta[plan.objetivo] === "0.00";
  return (
    <div className="flex flex-col gap-4">
      <Objetivo vista={vista} objetivo={plan.objetivo} alCambiar={alCambiar} />
      {vista.credito !== "0.00" && <p className="text-sm">{`Usamos primero tu crédito: ${enSoles(vista.credito)}.`}</p>}
      {sinCobro && <p className="text-sm">Tu crédito cubre lo elegido: no se cobra nada.</p>}
      {!sinCobro && <Medios plan={plan} restantes={restantes} error={errores.medios} alCambiar={alCambiar} />}
      {!sinCobro && partes.length > 1 && (
        <div className="grid gap-4 sm:grid-cols-3">
          {partes.map((parte, indice) => (
            <Monto key={parte.medio} parte={parte} esLaUltima={indice === partes.length - 1} error={errores[parte.medio]} alCambiar={(monto) => alCambiar({ montos: { ...plan.montos, [parte.medio]: monto } })} />
          ))}
        </div>
      )}
      {!sinCobro && partes.length === 1 && errores[partes[0].medio] && <p className="text-sm font-medium text-error">{errores[partes[0].medio]}</p>}
    </div>
  );
}
