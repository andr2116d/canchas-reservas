"use client";

import { createContext, type ReactNode, use } from "react";
import { useEleccionDelTurno } from "../../hooks/use-eleccion-del-turno";

type Partido = ReturnType<typeof useEleccionDelTurno>;

const ContextoDelPartido = createContext<Partido | undefined>(undefined);

/** Una sola elección del turno para toda la página: el panel de la foto y el plano del local la comparten. */
export function ProveedorDelPartido({ children }: { children: ReactNode }) {
  const partido = useEleccionDelTurno();
  return <ContextoDelPartido value={partido}>{children}</ContextoDelPartido>;
}

/** La elección compartida; solo dentro de `ProveedorDelPartido`. */
export function usePartido(): Partido {
  const partido = use(ContextoDelPartido);
  if (!partido) throw new Error("usePartido se usa dentro de ProveedorDelPartido.");
  return partido;
}
