"use client";

import { useState } from "react";
import type { MedioEnLinea, ObjetivoDelPago } from "../servicios/pago.api";
import { type ComprobanteDelPlan, BOLETA_INICIAL } from "../utilidades/comprobante-del-plan";
import type { DatosDeLosMedios } from "./cobrar-parte";

/** Lo que se elige pagar: el objetivo, los medios con el monto de cada uno, la aceptación y el correo. */
export interface PlanElegido {
  objetivo: ObjetivoDelPago;
  medios: MedioEnLinea[];
  montos: Partial<Record<MedioEnLinea, string>>;
  acepta: boolean;
  /** Otro correo solo para este pago, si el de la cuenta no lo acepta la pasarela. */
  correo: string;
  comprobante: ComprobanteDelPlan;
}

const PLAN_INICIAL: PlanElegido = { objetivo: "ADELANTO", medios: ["TARJETA"], montos: {}, acepta: false, correo: "", comprobante: BOLETA_INICIAL };
const DATOS_VACIOS: DatosDeLosMedios = { tarjeta: { numero: "", vencimiento: "", cvv: "" }, yape: { celular: "", codigo: "" } };

/** El plan elegido y los datos de cada medio; `alCambiar` limpia los errores mostrados. */
export function usePlanElegido(alCambiar: () => void) {
  const [plan, setPlan] = useState(PLAN_INICIAL);
  const [comprobanteTocado, setComprobanteTocado] = useState(false);
  const [datos, setDatos] = useState(DATOS_VACIOS);
  return {
    plan,
    comprobanteTocado,
    datos,
    cambiar(cambios: Partial<PlanElegido>) {
      if (cambios.comprobante) setComprobanteTocado(true);
      setPlan((actual) => ({ ...actual, ...cambios }));
      alCambiar();
    },
    cambiarDatos(cambios: Partial<DatosDeLosMedios>) {
      setDatos((actuales) => ({ ...actuales, ...cambios }));
      alCambiar();
    },
    /** Tras cada intento se borran el CVV y el código de Yape: no se guardan ni se reusan. */
    olvidarCodigos() {
      setDatos((actuales) => ({ tarjeta: { ...actuales.tarjeta, cvv: "" }, yape: { ...actuales.yape, codigo: "" } }));
    },
    /** Lo cobrado sale del plan: lo que falta se reparte entre los medios que quedan. */
    quitarMedios(fuera: MedioEnLinea[]) {
      setPlan((actual) => {
        const medios = actual.medios.filter((medio) => !fuera.includes(medio));
        return { ...actual, medios: medios.length ? medios : actual.medios };
      });
    },
  };
}
