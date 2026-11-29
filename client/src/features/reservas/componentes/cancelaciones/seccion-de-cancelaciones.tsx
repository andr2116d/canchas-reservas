"use client";

import { useState } from "react";
import { ListaDePestanas } from "@/compartido/ui/lista-de-pestanas";
import type { PanelDelPersonal } from "../../utilidades/cancelacion-en-recepcion";
import { BuscarReservasDelCliente } from "./buscar-reservas-del-cliente";
import { ListaPorDevolver, usePorDevolver } from "./por-devolver";
import { PorEmergencia } from "./por-emergencia";

type Pestana = "por-devolver" | "por-emergencia" | "buscar-cliente";

/** Lo que recepción atiende tras una cancelación: lo pendiente, las emergencias y la búsqueda por cliente. */
export function SeccionDeCancelaciones({ panel }: { panel: PanelDelPersonal }) {
  const [activa, setActiva] = useState<Pestana>("por-devolver");
  const porDevolver = usePorDevolver();
  const pendientes = porDevolver.valor?.porDevolver.length;
  // Nombres cortos y menos relleno en el celular: las tres caben desde 360 px sin deslizar la barra.
  const pestanas = [
    { valor: "por-devolver", texto: pendientes ? `Por devolver (${pendientes})` : "Por devolver", className: "max-sm:px-2.5" },
    { valor: "por-emergencia", texto: "Emergencias", className: "max-sm:px-2.5" },
    { valor: "buscar-cliente", texto: "Clientes", className: "max-sm:px-2.5" },
  ] as const;
  return (
    <div className="flex flex-col gap-5">
      <ListaDePestanas etiqueta="Cancelaciones" pestanas={pestanas} activa={activa} alElegir={setActiva} />
      <div role="tabpanel" id={`panel-${activa}`} aria-labelledby={`pestana-${activa}`}>
        {activa === "por-devolver" && <ListaPorDevolver {...porDevolver} />}
        {activa === "por-emergencia" && <PorEmergencia panel={panel} />}
        {activa === "buscar-cliente" && <BuscarReservasDelCliente panel={panel} />}
      </div>
    </div>
  );
}
