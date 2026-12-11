import Link from "next/link";
import { Suspense } from "react";
import { EncabezadoDeSeccion } from "@/compartido/marco/encabezado-de-seccion";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { BOTON_SECUNDARIO } from "@/compartido/ui/estilos";
import { motivoDeLaDireccion, type PanelDelPersonal, volverDesde } from "../utilidades/cancelacion-en-recepcion";
import { CancelarEnRecepcion } from "./cancelar-en-recepcion";

type Parametros = Promise<{ codigo: string }>;
type Busqueda = Promise<Record<string, string | string[] | undefined>>;

async function Cancelacion({ panel, parametros, busqueda }: { panel: PanelDelPersonal; parametros: Parametros; busqueda: Busqueda }) {
  const [{ codigo }, { motivo, desde }] = await Promise.all([parametros, busqueda]);
  const volverA = volverDesde(panel, desde);
  const reubicarEn = `${panel}/reservas/${encodeURIComponent(codigo)}/reubicacion${desde === "cancelaciones" ? "?desde=cancelaciones" : ""}`;
  return (
    <>
      <EncabezadoDeSeccion titulo="Cancelar reserva" accion={<Link href={volverA} className={BOTON_SECUNDARIO}>Volver</Link>} />
      <CancelarEnRecepcion key={codigo} codigo={codigo} motivoInicial={motivoDeLaDireccion(motivo)} volverA={volverA} reubicarEn={reubicarEn} />
    </>
  );
}

/** La página de cancelar una reserva, igual en recepción y en administración. */
export function PaginaDeCancelacionEnRecepcion({ panel, params, searchParams }: { panel: PanelDelPersonal; params: Parametros; searchParams: Busqueda }) {
  return (
    <Suspense fallback={<CargaDeContenido texto="Cargando la reserva…" />}>
      <Cancelacion panel={panel} parametros={params} busqueda={searchParams} />
    </Suspense>
  );
}
