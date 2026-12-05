import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { direccionLegible } from "@/compartido/club/utilidades/direccion-legible";
import { horarioDeOficinaEnPalabras } from "@/compartido/club/utilidades/horario-de-oficina";
import { enlaceDeTelefono, telefonoLegible } from "@/compartido/club/utilidades/telefonos";
import type { ClubPublico } from "@/compartido/club/servicios/club";
import { agruparHorario } from "@/compartido/club/utilidades/horario-agrupado";
import { EnlaceDePaginaCompleta } from "@/compartido/sitio/enlace-de-pagina-completa";
import { RUTA_DE_RESERVAR } from "@/compartido/sitio/rutas-del-sitio";
import fotoDelEquipo from "../../../../public/imagenes/equipo.jpg";

const POR_CONFIGURAR = <span className="dato-por-configurar">Se configura en administración</span>;
const ENLACE = "font-semibold text-botella underline decoration-botella/30 underline-offset-4 hover:decoration-botella";

function Dato({ termino, children }: { termino: string; children: ReactNode }) {
  return <p className="grid grid-cols-[6.5rem_1fr] gap-2"><span className="text-grava">{termino}</span><span className="flex flex-col">{children}</span></p>;
}

/** Dirección, cada teléfono que haya para llamar y el correo; sin datos, dónde se configuran. */
export function DatosDeContacto({ local }: Pick<ClubPublico, "local">) {
  const telefonos = [local?.celular, local?.fijo].filter((t): t is string => Boolean(t));
  return (
    <address className="grid gap-3 not-italic">
      <Dato termino="Dirección">{local ? direccionLegible(local.direccion) : POR_CONFIGURAR}</Dato>
      <Dato termino={telefonos.length > 1 ? "Teléfonos" : "Teléfono"}>
        {local ? telefonos.map((t) => <a key={t} href={enlaceDeTelefono(t)} className={`${ENLACE} w-fit tabular-nums`}>{telefonoLegible(t)}</a>) : POR_CONFIGURAR}
      </Dato>
      <Dato termino="Correo">{local ? <a href={`mailto:${local.correo}`} className={`${ENLACE} w-fit break-all`}>{local.correo}</a> : POR_CONFIGURAR}</Dato>
      {local && <Dato termino="Oficina">{horarioDeOficinaEnPalabras(local.horarioDeOficina)}</Dato>}
    </address>
  );
}

/** Los días que abren las canchas, agrupados cuando comparten horas. */
export function HorarioDeAtencion({ horario }: Pick<ClubPublico, "horario">) {
  if (!horario) return <p className="text-grava">Pronto publicaremos nuestro horario.</p>;
  return (
    <dl className="flex flex-col gap-1">
      {agruparHorario(horario.dias).map((tramo) => (
        <div key={tramo.dias} className="flex justify-between gap-4 border-b border-dashed border-linea py-1.5 last:border-b-0">
          <dt>{tramo.dias}</dt>
          <dd className="font-bold tabular-nums">{tramo.horas}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Sobre la foto del equipo: crear la cuenta o ver los turnos libres. */
export function InvitacionDelClub({ className = "" }: { className?: string }) {
  return (
    <aside aria-labelledby="invitacion-titulo" className={`invitacion-del-club ${className}`}>
      <Image src={fotoDelEquipo} alt="" fill sizes="(min-width: 768px) 50vw, 100vw" className="invitacion-del-club__foto" />
      <h2 id="invitacion-titulo" className="font-titular text-5xl leading-none font-black text-papel">¿Armamos el partido?</h2>
      <p className="text-tiza/85">Crea tu cuenta y reserva tu próximo turno en un minuto.</p>
      <div className="flex flex-wrap gap-3">
        <EnlaceDePaginaCompleta href="/registro" className="boton-del-sitio boton-del-sitio--capitan boton-del-sitio--grande">Crear mi cuenta</EnlaceDePaginaCompleta>
        <Link href={RUTA_DE_RESERVAR} className="boton-del-sitio boton-del-sitio--vidrio boton-del-sitio--grande">Ver turnos libres</Link>
      </div>
    </aside>
  );
}

/** Cómo llegar y cuándo atiende el club, junto a una invitación a crear la cuenta. */
export function ContactoDelClub({ horario, local }: Pick<ClubPublico, "horario" | "local">) {
  return (
    <div className="grid gap-5 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <div className="flex flex-col gap-6 rounded-3xl border border-linea bg-papel p-7">
        <DatosDeContacto local={local} />
        <section aria-labelledby="horario-titulo" className="flex flex-col gap-2">
          <h3 id="horario-titulo" className="font-extrabold">Horario de atención</h3>
          <HorarioDeAtencion horario={horario} />
        </section>
      </div>
      <InvitacionDelClub />
    </div>
  );
}
