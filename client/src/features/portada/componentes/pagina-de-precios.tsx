import type { ClubPublico } from "@/compartido/club/servicios/club";
import { CalculadoraDelTurno } from "./calculadora-del-turno";
import { MarcadorDePrecios } from "./marcador-de-precios";
import { MaterialQuePrestamos } from "./material-que-prestamos";
import { NotasDePrecios } from "./precios-del-club";
import { ReglaDeCancelacion } from "./regla-de-cancelacion";

/** Si cancelas: la regla vigente en una tarjeta, junto al material que presta el local. */
function SiCancelas({ cancelacion }: Pick<ClubPublico, "cancelacion">) {
  return (
    <section aria-labelledby="si-cancelas-titulo" className="tarjeta-de-precios flex flex-col gap-3 text-grava">
      <h2 id="si-cancelas-titulo" className="font-titular text-3xl leading-none font-black text-tinta">Si cancelas</h2>
      <p>Cancelas desde tu cuenta hasta que empiece el turno. Del adelanto se devuelve según cuánto antes lo hagas:</p>
      <ReglaDeCancelacion cancelacion={cancelacion} />
    </section>
  );
}

/** Los precios del local: el marcador, la calculadora para dividir el turno, la cancelación y el material. */
export function PaginaDePrecios({ club }: { club: ClubPublico }) {
  if (club.tarifas.length === 0) return <p className="tarjeta-de-precios text-grava">Pronto publicaremos nuestros precios.</p>;
  return (
    <div className="flex flex-col gap-6">
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,25rem)]">
        <div className="flex flex-col gap-6">
          <MarcadorDePrecios tarifas={club.tarifas} horario={club.horario} />
          <NotasDePrecios tarifas={club.tarifas} adelanto={club.adelanto} />
        </div>
        <CalculadoraDelTurno tarifas={club.tarifas} />
      </div>
      <div className="grid items-start gap-6 md:grid-cols-2">
        <SiCancelas cancelacion={club.cancelacion} />
        <MaterialQuePrestamos adicionales={club.adicionales} />
      </div>
    </div>
  );
}
