import type { InputHTMLAttributes, ReactNode } from "react";
import { EtiquetaDeCampo } from "@/compartido/formulario/etiqueta-de-campo";

interface CampoDePagoProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "name" | "onChange"> {
  id: string;
  etiqueta: string;
  ayuda?: string;
  error?: string;
  opcional?: boolean;
  accesorio?: ReactNode;
  alCambiar: (valor: string) => void;
}

/**
 * Un dato del pago o comprobante. No tiene `name`: nunca viaja en un formulario enviado a La Previa.
 */
export function CampoDePago({ id, etiqueta, ayuda, error, opcional, accesorio, alCambiar, className = "", ...entrada }: CampoDePagoProps) {
  const descripcion = [ayuda && `${id}-ayuda`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <EtiquetaDeCampo htmlFor={id} opcional={opcional}>{etiqueta}{opcional && " "}</EtiquetaDeCampo>
      <div className="relative">
        <input
          id={id}
          onChange={(evento) => alCambiar(evento.currentTarget.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={descripcion}
          className={`w-full rounded-lg border border-linea bg-papel px-3.5 py-2.5 text-base text-tinta tabular-nums outline-none focus-visible:border-botella focus-visible:ring-3 focus-visible:ring-botella/25 read-only:cursor-default read-only:bg-tiza aria-invalid:border-error ${accesorio ? "pr-10" : ""}`}
          {...entrada}
        />
        {accesorio}
      </div>
      {ayuda && <p id={`${id}-ayuda`} className="text-xs text-grava">{ayuda}</p>}
      <p id={`${id}-error`} aria-live="polite" className="text-sm font-medium text-error empty:hidden">{error}</p>
    </div>
  );
}
