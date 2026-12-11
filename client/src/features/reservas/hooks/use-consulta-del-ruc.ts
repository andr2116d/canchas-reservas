"use client";

import { useEffect, useRef, useState } from "react";
import { reglaDeRuc } from "@/compartido/formulario/regla-de-ruc";
import { consultarRuc, type ResultadoDeConsultaDeRuc } from "../servicios/consulta-de-ruc.api";
import type { ComprobanteDelPlan } from "../utilidades/comprobante-del-plan";

export type EstadoDeConsultaDeRuc = ResultadoDeConsultaDeRuc["tipo"] | "esperando-ruc" | "consultando";

const cacheDeRuc = new Map<string, ResultadoDeConsultaDeRuc>();
const ESPERA_BUSQUEDA = "Espera a que termine la búsqueda del RUC.";

/** Vacía la caché en memoria entre pruebas unitarias. */
export function limpiarCacheDeRuc() {
  cacheDeRuc.clear();
}

function errorDelResultado(resultado: ResultadoDeConsultaDeRuc): string | undefined {
  if (resultado.tipo === "no-encontrado") return "No encontramos este RUC en SUNAT. Revisa el número.";
  if (resultado.tipo === "inactivo") {
    return `Este RUC figura como ${resultado.estado} en SUNAT y no puede recibir facturas.`;
  }
  return undefined;
}

function aplicarResultado(
  actual: ComprobanteDelPlan,
  resultado: ResultadoDeConsultaDeRuc,
  alCambiar: (comprobante: ComprobanteDelPlan) => void,
) {
  if (resultado.tipo === "encontrado") {
    alCambiar({ ...actual, razonSocial: resultado.razonSocial, direccion: resultado.direccion ?? "", errorDeRuc: undefined });
    return;
  }
  if (resultado.tipo === "no-disponible") {
    alCambiar({ ...actual, errorDeRuc: undefined });
    return;
  }
  alCambiar({ ...actual, razonSocial: "", direccion: "", errorDeRuc: errorDelResultado(resultado) });
}

/**
 * Busca los datos del RUC apenas tiene 11 dígitos válidos. Llena y bloquea razón social y dirección
 * (sin opción de corregir), bloquea si no existe o está de baja y libera los campos si el servicio falla.
 */
export function useConsultaDelRuc(
  comprobante: ComprobanteDelPlan,
  alCambiar: (comprobante: ComprobanteDelPlan) => void,
  codigoReserva?: string,
) {
  const actualRef = useRef({ comprobante, alCambiar });
  useEffect(() => {
    actualRef.current = { comprobante, alCambiar };
  });
  const [respuesta, setRespuesta] = useState<{ ruc: string; resultado: ResultadoDeConsultaDeRuc }>();
  const rucValido = comprobante.tipo === "FACTURA" && !reglaDeRuc(comprobante.ruc) ? comprobante.ruc.trim() : undefined;

  useEffect(() => {
    if (!rucValido) return;
    const guardado = cacheDeRuc.get(rucValido);
    if (guardado) {
      aplicarResultado(actualRef.current.comprobante, guardado, actualRef.current.alCambiar);
      return;
    }
    let vigente = true;
    actualRef.current.alCambiar({ ...actualRef.current.comprobante, errorDeRuc: ESPERA_BUSQUEDA });
    void consultarRuc(rucValido, codigoReserva).then((resultado) => {
      if (!vigente) return;
      if (resultado.tipo !== "no-disponible") cacheDeRuc.set(rucValido, resultado);
      setRespuesta({ ruc: rucValido, resultado });
      aplicarResultado(actualRef.current.comprobante, resultado, actualRef.current.alCambiar);
    });
    return () => { vigente = false; };
  }, [rucValido, codigoReserva]);

  const resuelto = rucValido ? (cacheDeRuc.get(rucValido) ?? (respuesta?.ruc === rucValido ? respuesta.resultado : undefined)) : undefined;
  const estado: EstadoDeConsultaDeRuc = !rucValido ? "esperando-ruc" : resuelto ? resuelto.tipo : "consultando";
  const razonBloqueada = estado !== "no-disponible";
  const direccionBloqueada = estado !== "no-disponible" && !(resuelto?.tipo === "encontrado" && !resuelto.direccion);
  const errorDeConsulta = resuelto ? errorDelResultado(resuelto) : undefined;
  const condicion = resuelto?.tipo === "encontrado" ? resuelto.condicion : null;
  const cambiarRuc = (valor: string) => {
    const ruc = valor.replace(/\D/g, "").slice(0, 11);
    const limpiarDatos = ruc !== comprobante.ruc && (estado !== "no-disponible" || comprobante.errorDeRuc !== undefined);
    alCambiar({
      ...comprobante,
      ruc,
      ...(limpiarDatos ? { razonSocial: "", direccion: "" } : {}),
      errorDeRuc: undefined,
    });
  };
  return { estado, razonBloqueada, direccionBloqueada, errorDeConsulta, condicion, cambiarRuc };
}
