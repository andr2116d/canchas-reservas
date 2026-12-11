import Link from "next/link";
import { Suspense } from "react";
import { EncabezadoDeSeccion } from "@/compartido/marco/encabezado-de-seccion";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { BOTON_SECUNDARIO } from "@/compartido/ui/estilos";
import { type PanelDelPersonal, volverDesde } from "../utilidades/cancelacion-en-recepcion";
import { ReubicarReserva } from "./reubicar-reserva";

type Parametros = Promise<{ codigo: string }>;
type Busqueda = Promise<Record<string, string | string[] | undefined>>;

async function Reubicacion({ panel, parametros, busqueda }: { panel: PanelDelPersonal; parametros: Parametros; busqueda: Busqueda }) {
  const [{ codigo }, { desde }] = await Promise.all([parametros, busqueda]);
  const volverA = volverDesde(panel, desde);
  const falla = `${panel}/reservas/${encodeURIComponent(codigo)}/cancelacion?motivo=FALLA_DEL_LOCAL`;
  const cancelarPorFalla = desde === "cancelaciones" ? `${falla}&desde=cancelaciones` : falla;
  return (
    <>
      <EncabezadoDeSeccion titulo="Reubicar reserva" accion={<Link href={volverA} className={BOTON_SECUNDARIO}>Volver</Link>} />
      <ReubicarReserva key={codigo} codigo={codigo} volverA={volverA} cancelarPorFalla={cancelarPorFalla} />
    </>
  );
}

/** La página de reubicar una reserva en otra cancha, igual en recepción y administración. */
export function PaginaDeReubicacionDelPersonal({ panel, params, searchParams }: { panel: PanelDelPersonal; params: Parametros; searchParams: Busqueda }) {
  return (
    <Suspense fallback={<CargaDeContenido texto="Buscando canchas libres…" />}>
      <Reubicacion panel={panel} parametros={params} busqueda={searchParams} />
    </Suspense>
  );
}
