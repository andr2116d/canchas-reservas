import type { Metadata } from "next";
import Link from "next/link";
import { EncabezadoDeSeccion } from "@/compartido/marco/encabezado-de-seccion";
import { BOTON_SECUNDARIO } from "@/compartido/ui/estilos";
import { ReubicarReserva } from "@/features/reservas/componentes/reubicar-reserva";
import { volverDesde } from "@/features/reservas/utilidades/cancelacion-en-recepcion";

export const metadata: Metadata = { title: "Reubicar reserva · La Previa" };

/** Solo recepción reubica: pasa la reserva a otra cancha del mismo tipo, en el mismo horario. */
export default async function PaginaDeReubicacion({ params, searchParams }: { params: Promise<{ codigo: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ codigo }, { desde }] = await Promise.all([params, searchParams]);
  const volverA = volverDesde("/recepcion", desde);
  const falla = `/recepcion/reservas/${encodeURIComponent(codigo)}/cancelacion?motivo=FALLA_DEL_LOCAL`;
  const cancelarPorFalla = desde === "cancelaciones" ? `${falla}&desde=cancelaciones` : falla;
  return (
    <>
      <EncabezadoDeSeccion titulo="Reubicar reserva" accion={<Link href={volverA} className={BOTON_SECUNDARIO}>Volver</Link>} />
      <ReubicarReserva key={codigo} codigo={codigo} volverA={volverA} cancelarPorFalla={cancelarPorFalla} />
    </>
  );
}
