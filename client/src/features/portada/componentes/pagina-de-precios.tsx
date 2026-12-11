import type { ClubPublico } from "@/compartido/club/servicios/club";
import { CancelacionEnSoles } from "./cancelacion-en-soles";
import { ComoSeCobra, TurnoQueCruzaLaNoche } from "./como-se-cobra";
import { MarcadorDePrecios } from "./marcador-de-precios";
import { MaterialQuePrestamos } from "./material-que-prestamos";

/**
 * Los precios del local con todo lo que la página principal no alcanza a decir: cómo se cobra, el turno
 * que cruza a la noche, lo que se devuelve al cancelar en soles y el material que se presta.
 */
export function PaginaDePrecios({ club }: { club: ClubPublico }) {
  if (club.tarifas.length === 0) return <p className="tarjeta-del-sitio text-grava">Pronto publicaremos nuestros precios.</p>;
  return (
    <div className="flex flex-col gap-6">
      <MarcadorDePrecios tarifas={club.tarifas} horario={club.horario} />
      <ComoSeCobra adelanto={club.adelanto} turnosPorReserva={club.turnosPorReserva} pagoConQr={club.pagoConQr !== false} />
      <TurnoQueCruzaLaNoche tarifas={club.tarifas} />
      <div className="grid items-start gap-6 md:grid-cols-2">
        <CancelacionEnSoles cancelacion={club.cancelacion} tarifas={club.tarifas} />
        <MaterialQuePrestamos adicionales={club.adicionales} />
      </div>
    </div>
  );
}
