"use client";

import { useState } from "react";
import { aCentimosExactos } from "@/compartido/dinero/redondeo";
import {
  BOLETA_INICIAL, comprobanteDelPedido, erroresDeLaFactura, type ComprobanteDelPlan,
} from "../utilidades/comprobante-del-plan";

const TOPE_BOLETA_SIN_DOCUMENTO = "700.00";
const CAMPOS_DE_FACTURA: Record<string, string> = {
  "factura.ruc": "facturaRuc",
  "factura.razonSocial": "facturaRazonSocial",
  "factura.direccion": "facturaDireccion",
  facturaRuc: "facturaRuc",
  facturaRazonSocial: "facturaRazonSocial",
  facturaDireccion: "facturaDireccion",
  boletaSinDocumento: "boletaSinDocumento",
};

function erroresDeComprobante(errores: Record<string, string>) {
  const mapeados: Record<string, string> = {};
  for (const [campo, mensaje] of Object.entries(errores)) {
    const clave = campo.replace(/^cobro\./, "");
    const nombre = clave.startsWith("documentoDeBoleta") ? "documentoDeBoleta" : CAMPOS_DE_FACTURA[clave];
    if (nombre) mapeados[nombre] = mensaje;
  }
  return mapeados;
}

/** Propone el comprobante, conserva la elección y valida los datos requeridos en recepción. */
export function useComprobanteDeRecepcion(titularTieneDocumento: boolean, monto: string) {
  const centimos = aCentimosExactos(monto);
  const permiteSinDocumento = centimos > 0 && centimos <= aCentimosExactos(TOPE_BOLETA_SIN_DOCUMENTO);
  const pideDocumento = !titularTieneDocumento;
  const [eleccion, elegir] = useState<ComprobanteDelPlan>();
  const [errores, setErrores] = useState<Record<string, string>>({});
  const tipoInicial = pideDocumento && permiteSinDocumento ? "BOLETA_SIN_DOCUMENTO" : BOLETA_INICIAL.tipo;
  const base = eleccion ?? { ...BOLETA_INICIAL, tipo: tipoInicial };
  const comprobante = !permiteSinDocumento && base.tipo === "BOLETA_SIN_DOCUMENTO"
    ? { ...base, tipo: BOLETA_INICIAL.tipo }
    : base;

  function setComprobante(nuevo: ComprobanteDelPlan) {
    elegir(nuevo);
    setErrores({});
  }

  function validar() {
    const encontrados = erroresDeLaFactura(comprobante, pideDocumento);
    setErrores(encontrados);
    return Object.keys(encontrados).length === 0;
  }

  function aplicarErroresDelServer(respuesta: Record<string, string>) {
    const encontrados = erroresDeComprobante(respuesta);
    if (!Object.keys(encontrados).length) return false;
    setErrores(encontrados);
    return true;
  }

  const campos = {
    comprobante, errores, permiteSinDocumento, topeSinDocumento: TOPE_BOLETA_SIN_DOCUMENTO,
    invitada: pideDocumento, voz: "recepcion" as const, alCambiar: setComprobante,
  };
  return { campos, validar, aplicarErroresDelServer, paraEnviar: () => comprobanteDelPedido(comprobante, pideDocumento) };
}
