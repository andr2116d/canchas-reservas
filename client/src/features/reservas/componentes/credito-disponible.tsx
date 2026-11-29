"use client";

import { useEffect, useState } from "react";
import { escucharAvisos } from "@/compartido/avisos/canal-de-avisos";
import { enSoles } from "@/compartido/ui/textos-del-local";
import { consultarMiCredito } from "../servicios/mis-reservas.api";

/** El crédito que el jugador tiene a favor, al día cuando recepción habilita uno nuevo. */
export function CreditoDisponible() {
  const [disponible, setDisponible] = useState<string>();

  useEffect(() => {
    let vigente = true;
    const consultar = () => void consultarMiCredito().then((monto) => vigente && setDisponible(monto));
    consultar();
    const dejarDeEscuchar = escucharAvisos(consultar, "reservas");
    return () => {
      vigente = false;
      dejarDeEscuchar();
    };
  }, []);

  if (!disponible || disponible === "0.00") return null;
  return (
    <p className="rounded-2xl border border-white/80 bg-capitan/40 px-5 py-3 font-semibold text-tinta">
      {`Tienes ${enSoles(disponible)} de crédito para tu próxima reserva. No vence.`}
    </p>
  );
}
