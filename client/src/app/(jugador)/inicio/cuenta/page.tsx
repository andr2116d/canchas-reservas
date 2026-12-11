import type { Metadata } from "next";
import { Suspense } from "react";
import { CargaDelPanel } from "@/compartido/marco/carga-del-panel";
import { ContenidoDelJugador } from "@/compartido/sitio/marco-del-jugador";
import { MiCuenta } from "@/features/cuenta/componentes/mi-cuenta";

export const metadata: Metadata = { title: "Mi cuenta · La Previa" };

export default function PaginaDeMiCuentaDelJugador() {
  return (
    <ContenidoDelJugador>
      <Suspense fallback={<CargaDelPanel />}>
        <MiCuenta rol="JUGADOR" />
      </Suspense>
    </ContenidoDelJugador>
  );
}
