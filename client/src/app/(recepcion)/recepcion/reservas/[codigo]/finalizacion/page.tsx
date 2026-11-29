import type { Metadata } from "next";
import Link from "next/link";
import { EncabezadoDeSeccion } from "@/compartido/marco/encabezado-de-seccion";
import { BOTON_SECUNDARIO } from "@/compartido/ui/estilos";
import { FinalizarTurno } from "@/features/reservas/componentes/finalizar-turno";

export const metadata: Metadata = { title: "Finalizar turno · La Previa" };

export default async function PaginaDeFinalizacion({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  return (
    <>
      <EncabezadoDeSeccion titulo="Finalizar turno" accion={<Link href="/recepcion" className={BOTON_SECUNDARIO}>Volver a la agenda</Link>} />
      <FinalizarTurno key={codigo} codigo={codigo} />
    </>
  );
}
