import type { Metadata } from "next";
import Link from "next/link";
import { EncabezadoDeSeccion } from "@/compartido/marco/encabezado-de-seccion";
import { BOTON_SECUNDARIO } from "@/compartido/ui/estilos";
import { QuitarTurnos } from "@/features/reservas/componentes/quitar-turnos";

export const metadata: Metadata = { title: "Quitar turnos · La Previa" };

export default async function PaginaDeQuitarTurnosAdmin({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  return (
    <>
      <EncabezadoDeSeccion titulo="Quitar turnos" accion={<Link href="/administracion/agenda" className={BOTON_SECUNDARIO}>Volver a la agenda</Link>} />
      <QuitarTurnos key={codigo} codigo={codigo} rutaDeVuelta="/administracion/agenda" />
    </>
  );
}
