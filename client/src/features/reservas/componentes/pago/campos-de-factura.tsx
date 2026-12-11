"use client";

import { TextoDeEnvio } from "@/compartido/ui/texto-de-envio";
import { type EstadoDeConsultaDeRuc, useConsultaDelRuc } from "../../hooks/use-consulta-del-ruc";
import type { ComprobanteDelPlan } from "../../utilidades/comprobante-del-plan";
import { CampoDePago } from "./campo-de-pago";

const CANDADO = (
  <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-grava" aria-hidden="true">
    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  </span>
);

function mensajeDelRuc(estado: EstadoDeConsultaDeRuc, condicion: string | null): string | undefined {
  if (estado === "esperando-ruc") return "Escribe los 11 dígitos del RUC y traemos los datos de SUNAT.";
  if (estado === "no-disponible") return "No pudimos consultar el RUC ahora. Escribe la razón social a mano.";
  if (estado === "encontrado") {
    return condicion && condicion !== "HABIDO"
      ? `Datos traídos de SUNAT con APIs Perú · Condición: ${condicion}.`
      : "Datos traídos de SUNAT con APIs Perú.";
  }
  return undefined;
}

interface CamposDeFacturaProps {
  comprobante: ComprobanteDelPlan;
  codigoReserva?: string;
  errores: Record<string, string | undefined>;
  alCambiar: (comprobante: ComprobanteDelPlan) => void;
}

/** RUC con búsqueda automática en SUNAT: llena y bloquea razón social y dirección sin opción de corregir. */
export function CamposDeFactura({ comprobante, codigoReserva, errores, alCambiar }: CamposDeFacturaProps) {
  const { estado, razonBloqueada, direccionBloqueada, errorDeConsulta, condicion, cambiarRuc } =
    useConsultaDelRuc(comprobante, alCambiar, codigoReserva);
  const aviso = mensajeDelRuc(estado, condicion);

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-[10rem_minmax(0,1fr)]">
        <CampoDePago
          id="ruc-de-la-factura"
          etiqueta="RUC"
          inputMode="numeric"
          placeholder="20123456789"
          value={comprobante.ruc}
          error={errores.facturaRuc ?? errorDeConsulta}
          alCambiar={cambiarRuc}
        />
        <CampoDePago
          id="razon-social-de-la-factura"
          etiqueta="Razón social"
          autoComplete="organization"
          readOnly={razonBloqueada}
          placeholder={razonBloqueada ? "Del RUC" : undefined}
          accesorio={razonBloqueada ? CANDADO : undefined}
          value={comprobante.razonSocial}
          error={errores.facturaRazonSocial}
          alCambiar={(razonSocial) => alCambiar({ ...comprobante, razonSocial: razonSocial.slice(0, 150) })}
        />
        <CampoDePago
          id="direccion-de-la-factura"
          etiqueta="Dirección fiscal"
          opcional
          readOnly={direccionBloqueada}
          placeholder={direccionBloqueada ? "Del RUC" : undefined}
          accesorio={direccionBloqueada ? CANDADO : undefined}
          className="sm:col-span-2"
          value={comprobante.direccion}
          error={errores.facturaDireccion}
          alCambiar={(direccion) => alCambiar({ ...comprobante, direccion: direccion.slice(0, 150) })}
        />
      </div>
      <p aria-live="polite" className="-mt-1 text-xs text-grava empty:hidden">
        {estado === "consultando" ? <TextoDeEnvio enviando texto="" textoAlEnviar="Buscando datos del RUC…" /> : aviso}
      </p>
    </div>
  );
}
