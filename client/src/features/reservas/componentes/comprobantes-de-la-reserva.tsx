"use client";

import { enSoles } from "@/compartido/ui/textos-del-local";
import { TARJETA } from "@/compartido/ui/estilos";
import { useComprobantes } from "../hooks/use-comprobantes";
import { type ComprobanteDeLaReserva, rutaDeDescarga } from "../servicios/comprobantes.api";

const NOMBRE: Record<ComprobanteDeLaReserva["tipo"], string> = {
  BOLETA: "Boleta de venta electrónica",
  FACTURA: "Factura electrónica",
  NOTA_DE_CREDITO: "Nota de crédito electrónica",
};
const ESTADO: Record<ComprobanteDeLaReserva["estado"], string> = {
  ACEPTADO: "Validado por SUNAT",
  POR_ENVIAR: "Enviándose a SUNAT…",
  RECHAZADO: "Rechazado por SUNAT",
};

const ENLACE = "inline-block py-0.5 font-bold text-botella underline underline-offset-4";

/** Los comprobantes electrónicos de la reserva (boletas, facturas y notas de crédito) para descargar. */
export function ComprobantesDeLaReserva({ codigo, pagado }: { codigo: string; pagado: string }) {
  const comprobantes = useComprobantes(codigo, pagado);
  if (!comprobantes.length) return null;
  return (
    <section aria-labelledby="titulo-comprobantes" className={`${TARJETA} flex flex-col gap-3`}>
      <h2 id="titulo-comprobantes" className="font-titular text-2xl font-black text-cancha">Comprobantes</h2>
      <ul className="flex flex-col gap-3">
        {comprobantes.map((comprobante) => (
          <li key={comprobante.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
            <span>
              <span className="block font-bold text-tinta">{`${NOMBRE[comprobante.tipo]} ${comprobante.serie}-${String(comprobante.numero).padStart(8, "0")}`}</span>
              <span className="text-grava">{`${enSoles(comprobante.total)} · ${ESTADO[comprobante.estado]}`}</span>
            </span>
            <span className="flex gap-3">
              <a href={rutaDeDescarga(codigo, comprobante.id, "pdf")} download className={ENLACE}>Descargar PDF</a>
              <a href={rutaDeDescarga(codigo, comprobante.id, "xml")} download className={ENLACE}>XML</a>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
