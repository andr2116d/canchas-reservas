import type { Metadata } from "next";
import Link from "next/link";
import { EncabezadoDeSeccion } from "@/compartido/marco/encabezado-de-seccion";
import { BOTON_SECUNDARIO } from "@/compartido/ui/estilos";
import { MaterialDeReserva } from "@/features/reservas/componentes/material-de-reserva";

export const metadata: Metadata = { title: "Material de la reserva · La Previa" };

export default async function PaginaDeMaterial({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  return (
    <>
      <EncabezadoDeSeccion titulo="Material de la reserva" accion={<Link href="/recepcion" className={BOTON_SECUNDARIO}>Volver a la agenda</Link>} />
      <MaterialDeReserva key={codigo} codigo={codigo} />
    </>
  );
}
