import Link from "next/link";
import type { ClubPublico } from "@/compartido/club/servicios/club";
import { consultarElClub } from "@/compartido/club/servicios/club.servidor";
import { direccionLegible } from "@/compartido/club/utilidades/direccion-legible";
import { horarioDeHoy } from "@/compartido/club/utilidades/horario-de-hoy";
import { ahoraDeLaPeticion } from "@/compartido/sesion/ahora-de-la-peticion";
import { diaEnLima } from "@/compartido/ui/fecha-en-lima";

const ICONO = { "aria-hidden": true, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, className: "mt-0.5 size-5 flex-none text-capitan" } as const;

interface DatosDeHoyProps extends Pick<ClubPublico, "local" | "horario"> {
  /** La fecha del local, `AAAA-MM-DD`. */
  hoy: string;
}

/** Dónde está el local y a qué hora abre hoy; lo que no se guardó no se muestra. */
export function DatosDeHoy({ local, horario, hoy }: DatosDeHoyProps) {
  if (!local && !horario) return null;
  return (
    <ul aria-label="El local hoy" className="flex flex-col gap-2.5 text-tiza/90">
      {local && (
        <li className="flex gap-3">
          <svg {...ICONO}><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg>
          <Link href="/contacto" className="underline decoration-tiza/30 underline-offset-4 hover:decoration-capitan">{direccionLegible(local.direccion)}</Link>
        </li>
      )}
      {horario && (
        <li className="flex gap-3">
          <svg {...ICONO}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
          <span>{horarioDeHoy(horario.dias, hoy)}</span>
        </li>
      )}
    </ul>
  );
}

/** Los datos de hoy leídos del server: la fecha es la de cada petición, por eso va dentro de un `Suspense`. */
export async function DatosDeHoyCargados() {
  const [club, ahora] = await Promise.all([consultarElClub(), ahoraDeLaPeticion()]);
  return <DatosDeHoy local={club.local} horario={club.horario} hoy={diaEnLima(ahora)} />;
}
