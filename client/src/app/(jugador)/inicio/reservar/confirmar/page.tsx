import type { Metadata } from "next";
import { Suspense } from "react";
import { consultarElClub } from "@/compartido/club/servicios/club.servidor";
import { direccionLegible } from "@/compartido/club/utilidades/direccion-legible";
import { EncabezadoDeLaReserva } from "@/compartido/reservas/encabezado-de-la-reserva";
import { leerTurnoElegido } from "@/compartido/sesion/turno-elegido";
import { RUTA_DE_RESERVAR } from "@/compartido/sitio/rutas-del-sitio";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { ConfirmarReserva, TurnoNoDisponible } from "@/features/reservas/componentes/confirmar-reserva";

export const metadata: Metadata = { title: "Confirma tu reserva · La Previa" };

type Parametros = Promise<Record<string, string | string[] | undefined>>;

async function TurnoDeLaDireccion({ parametros }: { parametros: Parametros }) {
  const [{ cancha, fecha, desde }, club] = await Promise.all([parametros, consultarElClub()]);
  const texto = (valor: unknown) => (typeof valor === "string" ? valor : "");
  const turno = leerTurnoElegido(new URLSearchParams({ cancha: texto(cancha), fecha: texto(fecha), desde: texto(desde) }));
  if (!turno) return <TurnoNoDisponible mensaje="No sabemos qué turno quieres reservar. Elígelo en el mapa." />;
  const local = { llegada: club.llegada, direccion: club.local && direccionLegible(club.local.direccion) };
  return <ConfirmarReserva turno={turno} local={local} />;
}

export default function PaginaDeConfirmacion({ searchParams }: { searchParams: Parametros }) {
  return (
    <div className="pagina-de-la-reserva pagina-de-la-reserva--clara">
      <EncabezadoDeLaReserva paso={2} titulo="Tu pase al partido" volver={{ href: RUTA_DE_RESERVAR, texto: "Cambiar turno" }} />
      <div className="envoltura-del-sitio pb-16">
        <Suspense fallback={<CargaDeContenido texto="Cargando tu turno…" />}>
          <TurnoDeLaDireccion parametros={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
