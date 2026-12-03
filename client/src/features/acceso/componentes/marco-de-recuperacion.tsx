import type { ReactNode } from "react";
import { FondoDeCancha } from "@/compartido/ui/fondo-de-cancha";
import { TarjetaDeAcceso } from "./tarjeta-de-acceso";

/** Marco de las pantallas de recuperación: la misma cancha y tarjeta que el inicio de sesión. */
export function MarcoDeRecuperacion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="relative isolate min-h-dvh overflow-hidden bg-cancha">
      <FondoDeCancha encuadre="acceso" />
      <TarjetaDeAcceso titulo={titulo} sobreCancha>
        {children}
      </TarjetaDeAcceso>
    </div>
  );
}
