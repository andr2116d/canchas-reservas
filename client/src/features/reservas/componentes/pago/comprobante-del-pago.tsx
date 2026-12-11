import { enSoles } from "@/compartido/ui/textos-del-local";
import type { TipoDocumento } from "@/compartido/formulario/reglas-de-datos-personales";
import type { ComprobanteDelPlan, TipoDeComprobante } from "../../utilidades/comprobante-del-plan";
import { CampoDePago } from "./campo-de-pago";

const OPCION = "flex cursor-pointer flex-col rounded-lg px-3 py-2.5 text-sm font-semibold text-grava transition-colors has-checked:bg-papel has-checked:text-botella has-checked:shadow-sm has-focus-visible:outline-2 has-focus-visible:outline-botella has-disabled:cursor-default has-disabled:opacity-65";
const SELECTOR = "min-h-11 rounded-xl border border-linea bg-papel px-3.5 text-sm text-tinta focus:border-botella focus:outline-none";

interface ComprobanteDelPagoProps {
  comprobante: ComprobanteDelPlan;
  topeSinDocumento: string;
  permiteSinDocumento: boolean;
  invitada?: boolean;
  voz?: "jugador" | "recepcion";
  errores: Record<string, string | undefined>;
  alCambiar: (comprobante: ComprobanteDelPlan) => void;
}

function opcionesPorVoz(voz: "jugador" | "recepcion"): { tipo: TipoDeComprobante; nombre: string; ayuda?: string }[] {
  return [
    {
      tipo: "BOLETA_IDENTIFICADA",
      nombre: voz === "recepcion" ? "Boleta a nombre del cliente" : "Boleta a mi nombre",
      ayuda: voz === "recepcion" ? "Con su DNI o carné de extranjería." : "Con tu DNI o carné de extranjería.",
    },
    { tipo: "BOLETA_SIN_DOCUMENTO", nombre: "Boleta sin documento" },
    { tipo: "FACTURA", nombre: "Factura para una empresa", ayuda: "Con el RUC de la empresa." },
  ];
}

function limpiarDocumento(tipo: TipoDocumento, valor: string): string {
  return tipo === "DNI"
    ? valor.replace(/\D/g, "").slice(0, 8)
    : valor.replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 12);
}

function DocumentoDeBoleta({ comprobante, error, cambiar }: { comprobante: ComprobanteDelPlan; error?: string; cambiar: (c: Partial<ComprobanteDelPlan>) => void }) {
  return (
    <div className="grid gap-3 sm:grid-cols-[12rem_minmax(0,1fr)]">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="tipo-documento-boleta" className="text-sm font-semibold text-tinta">Tipo de documento</label>
        <select
          id="tipo-documento-boleta"
          value={comprobante.tipoDocumento}
          onChange={(e) => {
            const tipoDocumento = e.target.value as TipoDocumento;
            cambiar({ tipoDocumento, numeroDocumento: limpiarDocumento(tipoDocumento, comprobante.numeroDocumento) });
          }}
          className={SELECTOR}
        >
          <option value="DNI">DNI</option>
          <option value="CARNE_EXTRANJERIA">Carné de extranjería</option>
        </select>
      </div>
      <CampoDePago
        id="numero-documento-boleta"
        etiqueta="Número de documento"
        inputMode={comprobante.tipoDocumento === "DNI" ? "numeric" : "text"}
        placeholder={comprobante.tipoDocumento === "DNI" ? "8 dígitos" : "9 a 12 caracteres"}
        value={comprobante.numeroDocumento}
        error={error}
        alCambiar={(valor) => cambiar({ numeroDocumento: limpiarDocumento(comprobante.tipoDocumento, valor) })}
      />
    </div>
  );
}

export function ComprobanteDelPago({ comprobante, topeSinDocumento, permiteSinDocumento, invitada = false, voz = "jugador", errores, alCambiar }: ComprobanteDelPagoProps) {
  const cambiar = (cambios: Partial<ComprobanteDelPlan>) => alCambiar({ ...comprobante, ...cambios });
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1.5 text-sm font-semibold text-tinta">Comprobante</legend>
      <div className="grid gap-1 rounded-xl bg-linea/60 p-1 sm:grid-cols-3">
        {opcionesPorVoz(voz).map(({ tipo, nombre, ayuda }) => {
          const sinDocumento = tipo === "BOLETA_SIN_DOCUMENTO";
          const elegida = comprobante.tipo === tipo;
          return (
            <label key={tipo} className={OPCION}>
              <input type="radio" name="comprobante" checked={elegida} disabled={sinDocumento && !permiteSinDocumento && !elegida} onChange={() => cambiar({ tipo })} className="sr-only" />
              <span>{nombre}</span>
              <span className="text-xs font-normal">{sinDocumento ? `Hasta ${enSoles(topeSinDocumento)} por cobro.` : ayuda}</span>
            </label>
          );
        })}
      </div>
      {errores.boletaSinDocumento && <p role="alert" className="text-sm font-semibold text-error">{errores.boletaSinDocumento}</p>}
      {invitada && comprobante.tipo === "BOLETA_IDENTIFICADA" && (
        <DocumentoDeBoleta comprobante={comprobante} error={errores.documentoDeBoleta} cambiar={cambiar} />
      )}
      {comprobante.tipo === "FACTURA" && (
        <div className="grid gap-3 sm:grid-cols-[10rem_minmax(0,1fr)]">
          <CampoDePago id="ruc-de-la-factura" etiqueta="RUC" inputMode="numeric" placeholder="20123456789" value={comprobante.ruc} error={errores.facturaRuc} alCambiar={(ruc) => cambiar({ ruc: ruc.replace(/\D/g, "").slice(0, 11) })} />
          <CampoDePago id="razon-social-de-la-factura" etiqueta="Razón social" autoComplete="organization" value={comprobante.razonSocial} error={errores.facturaRazonSocial} alCambiar={(razonSocial) => cambiar({ razonSocial: razonSocial.slice(0, 150) })} />
          <CampoDePago id="direccion-de-la-factura" etiqueta="Dirección fiscal" opcional className="sm:col-span-2" value={comprobante.direccion} error={errores.facturaDireccion} alCambiar={(direccion) => cambiar({ direccion: direccion.slice(0, 150) })} />
        </div>
      )}
      <p className="text-xs text-grava">
        {voz === "recepcion"
          ? "Se emite al confirmar el cobro para imprimir en mostrador y descargar desde la web del cliente."
          : "Al confirmarse el pago puedes descargar tu comprobante electrónico en esta reserva."}
      </p>
    </fieldset>
  );
}
