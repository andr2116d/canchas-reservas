import type { ReactNode } from "react";
import type { ClubPublico } from "@/compartido/club/servicios/club";
import { direccionLegible } from "@/compartido/club/utilidades/direccion-legible";
import { enlaceDeTelefono, telefonoLegible } from "@/compartido/club/utilidades/telefonos";
import { HorarioDeAtencion, InvitacionDelClub } from "./contacto-del-club";

function Bloque({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <h3 className="text-sm font-bold tracking-wide text-grava uppercase">{titulo}</h3>
      {children}
    </div>
  );
}

/** Lo justo para llegar: la dirección, el teléfono y el horario; el resto está en la página de contacto. */
export function ResumenDeContacto({ horario, local }: Pick<ClubPublico, "horario" | "local">) {
  const telefonos = [local?.celular, local?.fijo].filter((t): t is string => Boolean(t));
  return (
    <div className="grid items-stretch gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="tarjeta-del-sitio grid content-center gap-6 sm:grid-cols-[auto_minmax(0,1fr)] sm:gap-x-10">
        {local ? (
          <address className="contents not-italic">
            <div className="sm:col-span-2"><Bloque titulo="Dirección"><p className="text-xl text-tinta">{direccionLegible(local.direccion)}</p></Bloque></div>
            <Bloque titulo={telefonos.length > 1 ? "Teléfonos" : "Teléfono"}>
              {telefonos.map((t) => <a key={t} href={enlaceDeTelefono(t)} className="w-fit text-lg font-bold whitespace-nowrap text-botella underline decoration-botella/30 underline-offset-4 tabular-nums">{telefonoLegible(t)}</a>)}
            </Bloque>
          </address>
        ) : (
          <p className="dato-por-configurar w-fit sm:col-span-2">La dirección y el teléfono se configuran en administración</p>
        )}
        <Bloque titulo="Horario de atención"><HorarioDeAtencion horario={horario} /></Bloque>
      </div>
      <InvitacionDelClub className="min-h-[18rem]" />
    </div>
  );
}
