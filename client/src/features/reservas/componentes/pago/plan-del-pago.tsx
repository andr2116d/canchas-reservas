import type { ReactNode } from "react";
import { filtrarMonto } from "@/compartido/formulario/filtrar-monto";
import { LogoDeQr, LogoDeYape, LogosDeTarjetas } from "@/compartido/ui/medios-de-pago";
import { enSoles } from "@/compartido/ui/textos-del-local";
import type { PlanElegido } from "../../hooks/use-pago-en-linea";
import type { MedioEnLinea, ObjetivoDelPago, VistaDelPago } from "../../servicios/pago.api";
import { aCentimos } from "../../utilidades/parte-del-pago";
import { mediosEnLinea, type ParteDelPlan } from "../../utilidades/plan-de-pago";
import { BarraDeLaVaca } from "./barra-de-la-vaca";
import { NOMBRE_DEL_MEDIO } from "./nombre-del-medio";

const LOGO: Record<MedioEnLinea, ReactNode> = { TARJETA: <>Tarjeta <LogosDeTarjetas /></>, YAPE: <LogoDeYape />, BILLETERA: <LogoDeQr /> };

interface PlanDelPagoProps {
  vista: VistaDelPago;
  plan: PlanElegido;
  partes: ParteDelPlan[];
  restantes: number;
  repartoValido: boolean;
  errores: Record<string, string>;
  alCambiar: (cambios: Partial<PlanElegido>) => void;
}

/** El adelanto o el total, con el monto en grande: es lo primero que se decide. */
function Objetivo({ vista, objetivo, alCambiar }: { vista: VistaDelPago; objetivo: ObjetivoDelPago; alCambiar: PlanDelPagoProps["alCambiar"] }) {
  const saldoEnCaja = aCentimos(vista.falta.TOTAL) - aCentimos(vista.falta.ADELANTO);
  const detalleDelAdelanto = saldoEnCaja > 0
    ? `Los ${enSoles((saldoEnCaja / 100).toFixed(2))} restantes se pagan solo en caja al llegar.`
    : "El turno queda pagado por completo.";
  const opciones = [
    { valor: "ADELANTO" as const, nombre: "Adelanto", detalle: detalleDelAdelanto },
    { valor: "TOTAL" as const, nombre: "Total", detalle: "No pagas nada en caja al llegar." },
  ];
  return (
    <fieldset className="plan-del-pago__bloque">
      <legend className="plan-del-pago__pregunta">¿Cuánto pagas ahora?</legend>
      <div className="plan-del-pago__objetivos">
        {opciones.map(({ valor, nombre, detalle }) => (
          <label key={valor} className="plan-del-pago__objetivo">
            <input
              type="radio" name="objetivo" value={valor} checked={objetivo === valor} onChange={() => alCambiar({ objetivo: valor, montos: {} })} className="sr-only"
              aria-label={`${nombre} · ${enSoles(vista.falta[valor])}`} aria-describedby={`detalle-del-${valor.toLowerCase()}`}
            />
            <span aria-hidden="true" className="plan-del-pago__nombre">{nombre}</span>
            <strong aria-hidden="true">{enSoles(vista.falta[valor])}</strong>
            <span id={`detalle-del-${valor.toLowerCase()}`} className="plan-del-pago__detalle">{detalle}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Medios({ plan, restantes, conQr, falta, error, alCambiar }: Pick<PlanDelPagoProps, "plan" | "restantes" | "alCambiar"> & { conQr: VistaDelPago["conQr"]; falta: string; error?: string }) {
  const disponibles = mediosEnLinea(Boolean(conQr));
  const maxEnPantalla = Math.min(restantes, disponibles.length);
  const qrSinSaldo = conQr !== null && aCentimos(falta) < aCentimos(conQr.minimo);
  const ayuda = restantes <= 0
    ? ""
    : maxEnPantalla > 1
      ? `Hasta ${maxEnPantalla} medios, cobrados juntos con un solo botón.`
      : "Te queda un pago: elige un medio.";
  const alternar = (medio: MedioEnLinea) =>
    alCambiar({ medios: plan.medios.includes(medio) ? plan.medios.filter((otro) => otro !== medio) : [...plan.medios, medio] });
  return (
    <fieldset className="plan-del-pago__bloque" aria-describedby="medios-del-pago-ayuda medios-del-pago-error">
      <legend className="plan-del-pago__pregunta">{maxEnPantalla > 1 ? "¿Hacen la vaca? Combinen medios" : "¿Con qué pagas?"}</legend>
      <p id="medios-del-pago-ayuda" className="text-sm text-grava empty:hidden">{ayuda}</p>
      <div className="plan-del-pago__medios">
        {disponibles.map((medio) => (
          <label key={medio} className="plan-del-pago__medio" data-medio={medio}>
            <input
              type="checkbox" name="medios" value={medio} checked={plan.medios.includes(medio)}
              disabled={medio === "BILLETERA" && qrSinSaldo && !plan.medios.includes(medio)}
              aria-describedby={medio === "BILLETERA" && qrSinSaldo ? "qr-sin-saldo" : undefined}
              onChange={() => alternar(medio)} className="sr-only"
            />
            {LOGO[medio]}
          </label>
        ))}
      </div>
      {conQr && (
        <p id="qr-sin-saldo" aria-live="polite" className="text-sm text-grava empty:hidden">
          {qrSinSaldo ? `El QR requiere al menos ${enSoles(conQr.minimo)}. Usa tarjeta o Yape.` : ""}
        </p>
      )}
      <p id="medios-del-pago-error" aria-live="polite" className="text-sm font-medium text-error empty:hidden">{error}</p>
    </fieldset>
  );
}

function Monto({ parte, esLaUltima, error, alCambiar }: { parte: ParteDelPlan; esLaUltima: boolean; error?: string; alCambiar: (monto: string) => void }) {
  const id = `monto-con-${parte.medio.toLowerCase()}`;
  return (
    <li className="plan-del-pago__parte" data-medio={parte.medio}>
      <label htmlFor={id}>{`Con ${NOMBRE_DEL_MEDIO[parte.medio]}`}</label>
      <span className="plan-del-pago__soles">
        <span aria-hidden="true">S/</span>
        <input id={id} inputMode="decimal" value={parte.monto} readOnly={esLaUltima} onChange={(evento) => alCambiar(filtrarMonto(evento.currentTarget.value))} aria-invalid={Boolean(error)} aria-describedby={`${id}-ayuda ${id}-error`} />
      </span>
      <p id={`${id}-ayuda`} className="plan-del-pago__ayuda empty:hidden">{esLaUltima ? "Completa lo que falta." : ""}</p>
      <p id={`${id}-error`} aria-live="polite" className="plan-del-pago__error empty:hidden">{error}</p>
    </li>
  );
}

/** Cuánto pone cada medio: la barra que se reparte y una fila por medio; el último completa lo que falta. */
function Reparto({ plan, partes, falta, repartoValido, errores, alCambiar }: Omit<PlanDelPagoProps, "vista" | "restantes"> & { falta: string }) {
  const dosMedios = partes.length === 2 && partes[1].medio === "TARJETA";
  function cambiarMonto(medio: MedioEnLinea, monto: string) {
    const total = aCentimos(falta);
    const actual = partes.find((parte) => parte.medio === medio)?.monto ?? "";
    const otros = dosMedios ? 0 : partes.slice(0, -1)
      .filter((parte) => parte.medio !== medio)
      .reduce((suma, parte) => suma + (aCentimos(parte.monto) || 0), 0);
    const centimos = aCentimos(monto);
    if (Number.isFinite(centimos) && centimos + otros > total) return;
    const borrandoElTotal = actual.startsWith(monto) && monto.length === actual.length - 1 && aCentimos(actual) === total;
    if (Number.isFinite(centimos) && centimos === total && !borrandoElTotal) {
      alCambiar({ medios: [medio], montos: {} });
      return;
    }
    alCambiar({ montos: dosMedios ? { [medio]: monto } : { ...plan.montos, [medio]: monto } });
  }
  return (
    <div className="plan-del-pago__bloque">
      <BarraDeLaVaca partes={repartoValido ? partes : []} falta={falta} />
      {partes.length > 1 && (
        <ol className="plan-del-pago__partes">
          {partes.map((parte, indice) => (
            <Monto key={parte.medio} parte={parte} esLaUltima={!dosMedios && indice === partes.length - 1} error={errores[parte.medio]} alCambiar={(monto) => cambiarMonto(parte.medio, monto)} />
          ))}
        </ol>
      )}
      {partes.length === 1 && <p aria-live="polite" className="text-sm font-medium text-error empty:hidden">{errores[partes[0].medio]}</p>}
    </div>
  );
}

/** Qué se paga (adelanto o total), con qué medios y cuánto con cada uno. */
export function PlanDelPago({ vista, plan, partes, restantes, repartoValido, errores, alCambiar }: PlanDelPagoProps) {
  const falta = vista.falta[plan.objetivo];
  const sinCobro = falta === "0.00";
  return (
    <div className="plan-del-pago">
      <Objetivo vista={vista} objetivo={plan.objetivo} alCambiar={alCambiar} />
      <p className="text-sm text-grava">Los montos van en múltiplos de 10 céntimos, redondeados a tu favor.</p>
      {vista.credito !== "0.00" && <p className="text-sm">{`Usamos primero tu crédito: ${enSoles(vista.credito)}.`}</p>}
      {sinCobro && <p className="text-sm">Tu crédito cubre lo elegido: no se cobra nada.</p>}
      {!sinCobro && <Medios plan={plan} restantes={restantes} conQr={vista.conQr} falta={falta} error={errores.medios} alCambiar={alCambiar} />}
      {!sinCobro && <Reparto plan={plan} partes={partes} falta={falta} repartoValido={repartoValido} errores={errores} alCambiar={alCambiar} />}
    </div>
  );
}
