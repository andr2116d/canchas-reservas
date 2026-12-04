import { Suspense, type ReactNode } from "react";
import { MarcoDelJugador } from "@/compartido/sitio/marco-del-jugador";
import { EsperaDeCancha } from "@/compartido/ui/espera-de-cancha";

export default function LayoutDeJugador({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<EsperaDeCancha />}>
      <MarcoDelJugador>{children}</MarcoDelJugador>
    </Suspense>
  );
}
