import type { ReactNode } from "react";
import { exigirPanel } from "@/compartido/sesion/sesion.servidor";
import { ProveedorDeAvisos } from "@/compartido/ui/avisos-flotantes";
import { MarcoDelSitio } from "./marco-del-sitio";

/**
 * Las páginas de la cuenta del jugador van dentro de la web, con la misma barra y el mismo pie:
 * no es un panel aparte. Sin sesión de jugador, lleva a ingresar o a donde le toca.
 */
export async function MarcoDelJugador({ children }: { children: ReactNode }) {
  await exigirPanel("JUGADOR");
  return (
    <MarcoDelSitio>
      <ProveedorDeAvisos>
        <div className="marco-del-jugador">{children}</div>
      </ProveedorDeAvisos>
    </MarcoDelSitio>
  );
}

/** Limita el ancho de una página del jugador, incluso si otras rutas quedan montadas. */
export function ContenidoDelJugador({ children }: { children: ReactNode }) {
  return <div className="contenido-interno">{children}</div>;
}
