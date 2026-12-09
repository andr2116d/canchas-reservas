import type { ClubPublico } from "@/compartido/club/servicios/club";
import { AQuienAcudir } from "./a-quien-acudir";
import { DatosDeContacto, DatosDelProveedor, HorarioDeAtencion, InvitacionDelClub } from "./contacto-del-club";

const TITULO = "font-titular text-3xl leading-none font-black text-tinta";

/**
 * Todo para comunicarse con el local: dónde está y cómo llamar o escribir, cuándo abre, a quién acudir
 * según el caso y los datos del proveedor, con la invitación a reservar.
 */
export function PaginaDeContacto({ club }: { club: Pick<ClubPublico, "horario" | "local"> }) {
  return (
    <div className="flex flex-col gap-6">
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <section aria-labelledby="datos-titulo" className="tarjeta-del-sitio flex flex-col gap-5">
          <h2 id="datos-titulo" className={TITULO}>Llámanos o escríbenos</h2>
          <DatosDeContacto local={club.local} />
        </section>
        <section aria-labelledby="horario-titulo" className="tarjeta-del-sitio flex flex-col gap-4">
          <h2 id="horario-titulo" className={TITULO}>Horario de atención</h2>
          <HorarioDeAtencion horario={club.horario} />
        </section>
      </div>
      <AQuienAcudir />
      <div className="grid items-stretch gap-6 lg:grid-cols-2">
        <DatosDelProveedor local={club.local} />
        <InvitacionDelClub className="min-h-[17rem]" />
      </div>
    </div>
  );
}
