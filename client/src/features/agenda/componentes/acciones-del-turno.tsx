"use client";

import Link from "next/link";
import { useState } from "react";
import { TarjetaFlotante } from "@/compartido/ui/tarjeta-flotante";
import { ComprobantesEnRecepcion } from "@/features/reservas/componentes/comprobantes-en-recepcion";
import type { TurnoDeLaAgenda } from "../servicios/agenda";
import { type PanelDelPersonal, procesosDisponibles } from "../utilidades/procesos";

const PILDORA =
  "rounded-xl border border-linea bg-papel px-3 py-1.5 text-sm font-semibold text-botella hover:bg-tiza focus-visible:outline-2 focus-visible:outline-botella";

/** Enlaces a los procesos del turno y acceso rápido para imprimir o descargar sus comprobantes. */
export function AccionesDelTurno({ turno, panel }: { turno: TurnoDeLaAgenda; panel: PanelDelPersonal }) {
  const [verComprobantes, setVerComprobantes] = useState(false);
  const procesos = procesosDisponibles(turno.acciones);
  const tienePagos = turno.pagado !== "0.00";
  if (procesos.length === 0 && !tienePagos) return null;
  return (
    <div className="col-span-2 flex flex-wrap gap-1.5 lg:order-5 lg:col-span-1">
      {procesos.map(({ texto, ruta }) => (
        <Link key={texto} href={ruta(turno.codigo, panel)} className={PILDORA}>
          {texto}
        </Link>
      ))}
      {tienePagos && (
        <button type="button" onClick={() => setVerComprobantes(true)} className={PILDORA}>
          Comprobantes
        </button>
      )}
      {verComprobantes && (
        <TarjetaFlotante
          titulo={`Comprobantes · ${turno.codigo}`}
          abierta={verComprobantes}
          alCerrar={() => setVerComprobantes(false)}
        >
          <ComprobantesEnRecepcion codigo={turno.codigo} compacto />
        </TarjetaFlotante>
      )}
    </div>
  );
}
