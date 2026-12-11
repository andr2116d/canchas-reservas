import type { Metadata } from "next";
import Link from "next/link";
import { EncabezadoDeSeccion } from "@/compartido/marco/encabezado-de-seccion";
import { BOTON_SECUNDARIO } from "@/compartido/ui/estilos";
import { ContinuarTurno } from "@/features/reservas/componentes/continuar-turno";

export const metadata: Metadata = { title: "Continuar turno · La Previa" };

export default async function PaginaDeContinuacion({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  return (
    <>
      <EncabezadoDeSeccion titulo="Continuar turno" accion={<Link href="/recepcion" className={BOTON_SECUNDARIO}>Volver a la agenda</Link>} />
      <ContinuarTurno key={codigo} codigo={codigo} />
    </>
  );
}
