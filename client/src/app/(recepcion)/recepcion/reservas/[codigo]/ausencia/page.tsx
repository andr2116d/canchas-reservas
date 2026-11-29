import type { Metadata } from "next";
import Link from "next/link";
import { EncabezadoDeSeccion } from "@/compartido/marco/encabezado-de-seccion";
import { BOTON_SECUNDARIO } from "@/compartido/ui/estilos";
import { AusenciaDeReserva } from "@/features/reservas/componentes/ausencia-de-reserva";

export const metadata: Metadata = { title: "Marcar ausente · La Previa" };

export default async function PaginaDeAusencia({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  return (
    <>
      <EncabezadoDeSeccion titulo="Marcar ausente" accion={<Link href="/recepcion" className={BOTON_SECUNDARIO}>Volver a la agenda</Link>} />
      <AusenciaDeReserva key={codigo} codigo={codigo} />
    </>
  );
}
