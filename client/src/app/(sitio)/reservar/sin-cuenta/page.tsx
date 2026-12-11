import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { consultarElClub } from "@/compartido/club/servicios/club.servidor";
import { direccionLegible } from "@/compartido/club/utilidades/direccion-legible";
import { dominioCorporativo } from "@/compartido/formulario/dominio-corporativo";
import { EncabezadoDeLaReserva } from "@/compartido/reservas/encabezado-de-la-reserva";
import { sesionDeLaVisita } from "@/compartido/sesion/sesion.servidor";
import { conElTurno, leerTurnoElegido, RUTA_DE_CONFIRMACION } from "@/compartido/sesion/turno-elegido";
import { direccionDeLaEleccion } from "@/compartido/sitio/direccion-de-reservar";
import { RUTA_DE_RESERVAR } from "@/compartido/sitio/rutas-del-sitio";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { ConfirmarReservaInvitada } from "@/features/reservas/componentes/confirmar-reserva-invitada";
import { SinTurnoElegido } from "@/features/reservas/componentes/sin-turno-elegido";

export const metadata: Metadata = { title: "Reservar sin cuenta · La Previa" };

type Parametros = Promise<Record<string, string | string[] | undefined>>;

async function TurnoSinCuenta({ parametros }: { parametros: Parametros }) {
  const [{ cancha, fecha, desde, turnos }, club, sesion] = await Promise.all([
    parametros,
    consultarElClub(),
    sesionDeLaVisita(),
  ]);
  const texto = (valor: unknown) => (typeof valor === "string" ? valor : "");
  const turno = leerTurnoElegido(
    new URLSearchParams({ cancha: texto(cancha), fecha: texto(fecha), desde: texto(desde), turnos: texto(turnos) }),
  );
  if (sesion?.rol === "JUGADOR" && turno) redirect(conElTurno(RUTA_DE_CONFIRMACION, turno));
  const tipo = club.canchas.find(({ id }) => id === turno?.canchaId)?.tipo;
  const volver = turno && { href: direccionDeLaEleccion({ ...turno, tipo }), texto: "Cambiar turno" };
  const local = { llegada: club.llegada, direccion: club.local && direccionLegible(club.local.direccion) };
  return (
    <>
      <EncabezadoDeLaReserva paso={2} titulo="Reserva sin cuenta" volver={volver} />
      <div className="envoltura-del-sitio pb-16">
        {turno ? (
          <ConfirmarReservaInvitada turno={turno} local={local} dominio={dominioCorporativo()} />
        ) : (
          <SinTurnoElegido explicacion="Elige el día, la hora y la cancha para continuar." enlace={{ destino: RUTA_DE_RESERVAR, texto: "Elegir turno" }} />
        )}
      </div>
    </>
  );
}

export default function PaginaDeReservaSinCuenta({ searchParams }: { searchParams: Parametros }) {
  return (
    <div className="pagina-de-la-reserva pagina-de-la-reserva--clara">
      <Suspense fallback={<CargaDeContenido texto="Cargando tu turno…" />}>
        <TurnoSinCuenta parametros={searchParams} />
      </Suspense>
    </div>
  );
}
