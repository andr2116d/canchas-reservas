import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ContenidoDelJugador } from "@/compartido/sitio/marco-del-jugador";
import { EncabezadoDeSeccion } from "@/compartido/marco/encabezado-de-seccion";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { MisReservas } from "@/features/reservas/componentes/mis-reservas";
import { leerPaginaDelHistorial } from "@/features/reservas/utilidades/textos-de-mis-reservas";
import { RUTA_DE_RESERVAR } from "@/compartido/sitio/rutas-del-sitio";

export const metadata: Metadata = { title: "Mis reservas · La Previa" };

type Busqueda = Promise<Record<string, string | string[] | undefined>>;

async function ListaDeLaPagina({ busqueda }: { busqueda: Busqueda }) {
  const { pagina } = await busqueda;
  return <MisReservas pagina={leerPaginaDelHistorial(pagina)} />;
}

export default function PaginaDeMisReservas({ searchParams }: { searchParams: Busqueda }) {
  return (
    <ContenidoDelJugador>
      <EncabezadoDeSeccion
        titulo="Mis reservas"
        descripcion="Tus turnos por jugar y los que ya jugaste. Toca una reserva para ver su detalle."
        accion={<Link href={RUTA_DE_RESERVAR} className="font-bold text-capitan underline underline-offset-2">Reservar un turno</Link>}
      />
      <Suspense fallback={<CargaDeContenido texto="Cargando tus reservas…" />}>
        <ListaDeLaPagina busqueda={searchParams} />
      </Suspense>
    </ContenidoDelJugador>
  );
}
