"use client";

import { useFormContext, useWatch } from "react-hook-form";
import { CampoDeTexto } from "@/compartido/formulario/campo-de-texto";
import { EtiquetaDeCampo } from "@/compartido/formulario/etiqueta-de-campo";
import { aCentimosExactos, enTextoDeSoles, haciaAbajo, haciaArriba } from "@/compartido/dinero/redondeo";
import { filtrarMonto } from "@/compartido/formulario/filtrar-monto";
import { enSoles } from "@/compartido/ui/textos-del-local";
import { METODOS_DE_COBRO, type DatosDeCobro } from "../esquemas/recepcion.schema";

/** El monto exacto que se cobra o se devuelve: en efectivo se redondea a favor del cliente. */
export interface MontoExacto {
  monto: string;
  sentido: "COBRO" | "DEVOLUCION";
}

/** Como el server: en efectivo, cuánto se cobra o se entrega con monedas y, si cambia, el aviso. */
export function enEfectivo({ monto, sentido }: MontoExacto): { monto: string; aviso?: string } {
  const exacto = aCentimosExactos(monto);
  const conMonedas = sentido === "COBRO" ? haciaAbajo(exacto) : haciaArriba(exacto);
  if (conMonedas === exacto) return { monto };
  const verbo = sentido === "COBRO" ? "cobran" : "entregan";
  const diferencia = enSoles(enTextoDeSoles(Math.abs(exacto - conMonedas)));
  return {
    monto: enTextoDeSoles(conMonedas),
    aviso: `En efectivo se ${verbo} ${enSoles(enTextoDeSoles(conMonedas))}: los ${diferencia} se redondean a favor del cliente.`,
  };
}

export function CamposDelCobro({ ayuda, exacto }: { ayuda?: string; exacto?: MontoExacto }) {
  const { control, register, formState: { errors } } = useFormContext<DatosDeCobro>();
  const metodo = useWatch({ control, name: "metodo" });
  const redondeo = metodo === "EFECTIVO" && exacto ? enEfectivo(exacto).aviso : undefined;

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <CampoDeTexto nombre="monto" etiqueta="Monto" prefijo="S/" inputMode="decimal" filtrarEntrada={filtrarMonto} ayuda={ayuda} />
      <div className="flex flex-col gap-1.5">
        <EtiquetaDeCampo htmlFor="metodo">Método de pago</EtiquetaDeCampo>
        <select id="metodo" required aria-invalid={Boolean(errors.metodo)} aria-describedby={errors.metodo && "metodo-error"} className="w-full rounded-lg border border-linea bg-papel px-3.5 py-2.5 text-tinta focus-visible:outline-botella aria-invalid:border-error" {...register("metodo")}>
          <option value="">Elige un método</option>
          {Object.entries(METODOS_DE_COBRO).map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}
        </select>
        {errors.metodo && <p id="metodo-error" role="alert" className="text-sm text-error">{errors.metodo.message}</p>}
      </div>
      {(metodo === "YAPE" || metodo === "PLIN") && <CampoDeTexto nombre="numeroOperacion" etiqueta="Número de operación" maxLength={120} autoComplete="off" />}
      <p role="status" className="text-sm font-medium text-botella empty:hidden sm:col-span-2">{redondeo}</p>
    </div>
  );
}
