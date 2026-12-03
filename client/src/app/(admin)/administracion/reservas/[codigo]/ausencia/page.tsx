import type { Metadata } from "next";
import Link from "next/link";
import { EncabezadoDeSeccion } from "@/compartido/marco/encabezado-de-seccion";
import { BOTON_SECUNDARIO } from "@/compartido/ui/estilos";
import { AusenciaDeReserva } from "@/features/reservas/componentes/ausencia-de-reserva";

export const metadata: Metadata = { title: "Ausencia · La Previa" };

export default async function PaginaDeAusencia({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  return (
    <>
      <EncabezadoDeSeccion titulo="Ausencia" descripcion="Marca que el cliente no se presentó o corrige una ausencia marcada por error." accion={<Link href="/administracion/agenda" className={BOTON_SECUNDARIO}>Volver a la agenda</Link>} />
      <AusenciaDeReserva key={codigo} codigo={codigo} />
    </>
  );
}
