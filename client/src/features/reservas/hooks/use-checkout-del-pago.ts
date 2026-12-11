"use client";

import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { aCentimosExactos, enTextoDeSoles } from "@/compartido/dinero/redondeo";
import { abrirCheckout, type MedioDeCheckout } from "../servicios/checkout-de-culqi";
import type { ParteDelPlan } from "../utilidades/plan-de-pago";

export interface ParteEnCheckout {
  medio: MedioDeCheckout;
  monto: string;
  numero: number;
  cantidad: number;
}

/** Conserva el espacio del formulario y cierra la parte en curso al salir de la reserva. */
export function useCheckoutDelPago(codigo: string) {
  const ruta = usePathname();
  const id = `pago-culqi-${useId().replace(/[^\w-]/g, "")}`;
  const [parte, setParte] = useState<ParteEnCheckout>();
  const controlDelPlan = useRef<AbortController>(undefined);
  const controlDelFormulario = useRef<AbortController>(undefined);
  useEffect(() => {
    const cancelarAlSalir = () => {
      controlDelPlan.current?.abort();
      controlDelFormulario.current?.abort();
    };
    window.addEventListener("pagehide", cancelarAlSalir);
    return () => {
      window.removeEventListener("pagehide", cancelarAlSalir);
      cancelarAlSalir();
    };
  }, [ruta, codigo]);

  async function abrir(pagando: { medio: MedioDeCheckout; monto: string }, opciones: {
    partes: ParteDelPlan[]; llave: string; correo: string; conQr?: boolean;
  }) {
    const { partes, llave, correo, conQr } = opciones;
    const control = new AbortController();
    controlDelFormulario.current = control;
    const numero = partes.findIndex(({ medio }) => medio === pagando.medio) + 1;
    const monto = enTextoDeSoles(aCentimosExactos(pagando.monto));
    setParte({ ...pagando, monto, numero, cantidad: partes.length });
    try {
      return await abrirCheckout({ ...pagando, monto, llave, correo, contenedorId: id, senal: control.signal, conQr });
    } finally {
      controlDelFormulario.current = undefined;
      setParte(undefined);
    }
  }

  function iniciarPlan() {
    if (controlDelPlan.current) return undefined;
    controlDelPlan.current = new AbortController();
    return controlDelPlan.current.signal;
  }

  function terminarPlan() {
    controlDelPlan.current = undefined;
  }

  return { id, parte, iniciarPlan, terminarPlan, abrir, cancelar: () => controlDelFormulario.current?.abort() };
}
