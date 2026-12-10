import { AvisoDeReservasAnteriores } from "@/features/vinculacion-de-reservas/aviso-de-reservas-anteriores";
import type { Metadata } from "next";
import { Suspense } from "react";
import { CargaDelPanel } from "@/compartido/marco/carga-del-panel";
import { ContenidoDelJugador } from "@/compartido/sitio/marco-del-jugador";
import { Bienvenida } from "@/features/inicio/componentes/bienvenida";
import { MiPrevia } from "@/features/reservas/componentes/mi-previa";

export const metadata: Metadata = { title: "Mi previa · La Previa" };

export default function PaginaInicio() {
  return (
    <ContenidoDelJugador>
      <Suspense fallback={<CargaDelPanel />}>
        <Bienvenida />
        <AvisoDeReservasAnteriores />
        <MiPrevia />
      </Suspense>
    </ContenidoDelJugador>
  );
}
