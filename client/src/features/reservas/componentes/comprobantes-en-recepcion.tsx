"use client";

import { useCallback, useId } from "react";
import { useConsulta } from "@/compartido/api/use-consulta";
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO, TARJETA } from "@/compartido/ui/estilos";
import { enSoles } from "@/compartido/ui/textos-del-local";
import type { ComprobanteDeLaReserva } from "../servicios/comprobantes.api";
import { listarComprobantesDeRecepcion, rutaDePdfDeRecepcion, rutaDeXmlDeRecepcion } from "../servicios/comprobantes-de-recepcion.api";

const NOMBRE: Record<ComprobanteDeLaReserva["tipo"], string> = {
  BOLETA: "Boleta electrónica",
  FACTURA: "Factura electrónica",
  NOTA_DE_CREDITO: "Nota de crédito electrónica",
};
const ESTADO: Record<ComprobanteDeLaReserva["estado"], string> = {
  ACEPTADO: "Validado por SUNAT",
  POR_ENVIAR: "Pendiente de validación por SUNAT",
  RECHAZADO: "Rechazado por SUNAT",
};

function ComprobanteEnRecepcion({ codigo, comprobante }: { codigo: string; comprobante: ComprobanteDeLaReserva }) {
  const { id, tipo, serie, numero, total, estado } = comprobante;
  const nombre = `${NOMBRE[tipo]} ${serie}-${String(numero).padStart(8, "0")}`;
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 border-b border-linea py-2.5 text-sm last:border-b-0">
      <div>
        <p className="font-bold text-tinta">{nombre}</p>
        <p className="text-xs text-grava">{enSoles(total)} · {ESTADO[estado]}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <a href={rutaDePdfDeRecepcion(codigo, id, true)} target="_blank" rel="noopener noreferrer"
          aria-label={`Abrir PDF para imprimir · ${nombre} (otra pestaña)`} className={BOTON_PRINCIPAL}>
          Abrir para imprimir
        </a>
        <a href={rutaDePdfDeRecepcion(codigo, id)} download aria-label={`Descargar PDF · ${nombre}`} className={BOTON_SECUNDARIO}>
          PDF
        </a>
        <a href={rutaDeXmlDeRecepcion(codigo, id)} download aria-label={`Descargar XML · ${nombre}`} className={BOTON_SECUNDARIO}>
          XML
        </a>
      </div>
    </li>
  );
}

/** Muestra los comprobantes y sus representaciones para imprimir o descargar. */
export function ComprobantesEnRecepcion({ codigo, compacto = false }: { codigo: string; compacto?: boolean }) {
  const id = useId();
  const consultar = useCallback((senal: AbortSignal) => listarComprobantesDeRecepcion(codigo, senal), [codigo]);
  const { respuesta, recargar } = useConsulta(consultar);
  const lista = respuesta?.tipo === "aceptado" ? respuesta.cuerpo : [];
  const contenido = (
    <>
      {!respuesta && <p className="text-sm text-grava" role="status">Cargando comprobantes…</p>}
      {respuesta && respuesta.tipo !== "aceptado" && <p role="alert" className="text-sm text-error">{respuesta.mensaje}</p>}
      {respuesta?.tipo === "aceptado" && (
        lista.length ? <ul>{lista.map((comprobante) => <ComprobanteEnRecepcion key={comprobante.id} codigo={codigo} comprobante={comprobante} />)}</ul>
          : <p className="text-sm text-grava">Aún no hay comprobantes emitidos para esta reserva.</p>
      )}
      {respuesta && (lista.length === 0 || lista.some(({ estado }) => estado === "POR_ENVIAR")) && (
        <button type="button" className={`${BOTON_SECUNDARIO} self-start`} onClick={recargar}>Actualizar comprobantes</button>
      )}
    </>
  );
  if (compacto) return <div className="flex flex-col gap-2">{contenido}</div>;
  return (
    <section aria-labelledby={id} className={`${TARJETA} flex flex-col gap-2`}>
      <h3 id={id} className="font-titular text-xl font-black text-cancha">Comprobantes electrónicos</h3>
      {contenido}
    </section>
  );
}
