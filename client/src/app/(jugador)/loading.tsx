import { CargaDelPanel } from "@/compartido/marco/carga-del-panel";
import { ContenidoDelJugador } from "@/compartido/sitio/marco-del-jugador";

/** Mientras carga una sección del panel, la espera va dentro de la misma cancha. */
export default function CargandoSeccion() {
  return (
    <ContenidoDelJugador>
      <CargaDelPanel />
    </ContenidoDelJugador>
  );
}
