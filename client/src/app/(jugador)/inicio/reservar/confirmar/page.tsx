import type { Metadata } from "next";
import { Suspense } from "react";
import { consultarElClub } from "@/compartido/club/servicios/club.servidor";
import { direccionLegible } from "@/compartido/club/utilidades/direccion-legible";
import { EncabezadoDeLaReserva } from "@/compartido/reservas/encabezado-de-la-reserva";
import { leerTurnoElegido } from "@/compartido/sesion/turno-elegido";
import { direccionDeLaEleccion } from "@/compartido/sitio/direccion-de-reservar";
import { RUTA_DE_RESERVAR } from "@/compartido/sitio/rutas-del-sitio";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { ConfirmarReserva } from "@/features/reservas/componentes/confirmar-reserva";
import { SinTurnoElegido } from "@/features/reservas/componentes/sin-turno-elegido";

export const metadata: Metadata = { title: "Confirma tu reserva · La Previa" };

type Parametros = Promise<Record<string, string | string[] | undefined>>;

async function TurnoDeLaDireccion({ parametros }: { parametros: Parametros }) {
  const [{ cancha, fecha, desde, turnos }, club] = await Promise.all([parametros, consultarElClub()]);
  const texto = (valor: unknown) => (typeof valor === "string" ? valor : "");
  const turno = leerTurnoElegido(
    new URLSearchParams({ cancha: texto(cancha), fecha: texto(fecha), desde: texto(desde), turnos: texto(turnos) }),
  );
  const tipo = club.canchas.find(({ id }) => id === turno?.canchaId)?.tipo;
  const volver = turno && { href: direccionDeLaEleccion({ ...turno, tipo }), texto: "Cambiar turno" };
  const local = { llegada: club.llegada, direccion: club.local && direccionLegible(club.local.direccion), pagoConQr: club.pagoConQr };
  return (
    <>
      <EncabezadoDeLaReserva paso={2} titulo="Tu pase al partido" volver={volver} />
      <div className="envoltura-del-sitio pb-16">
        {turno ? (
          <ConfirmarReserva turno={turno} local={local} />
        ) : (
          <SinTurnoElegido explicacion="Elige el día, la hora y la cancha para continuar." enlace={{ destino: RUTA_DE_RESERVAR, texto: "Elegir turno" }} />
        )}
      </div>
    </>
  );
}

export default function PaginaDeConfirmacion({ searchParams }: { searchParams: Parametros }) {
  return (
    <div className="pagina-de-la-reserva pagina-de-la-reserva--clara">
      <Suspense fallback={<CargaDeContenido texto="Cargando tu turno…" />}>
        <TurnoDeLaDireccion parametros={searchParams} />
      </Suspense>
    </div>
  );
}
