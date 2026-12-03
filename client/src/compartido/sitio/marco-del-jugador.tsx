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
        <div className="marco-del-jugador">
          <div className="contenido-interno">{children}</div>
        </div>
      </ProveedorDeAvisos>
    </MarcoDelSitio>
  );
}
