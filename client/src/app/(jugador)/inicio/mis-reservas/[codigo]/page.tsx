import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EncabezadoDeSeccion } from "@/compartido/marco/encabezado-de-seccion";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { MiReservaEnVivo } from "@/features/reservas/componentes/mi-reserva-en-vivo";
import { consultarMiReserva } from "@/features/reservas/servicios/reservas.servidor";

export const metadata: Metadata = { title: "Tu reserva · La Previa" };

type Parametros = Promise<{ codigo: string }>;

async function ReservaCargada({ parametros }: { parametros: Parametros }) {
  const { codigo } = await parametros;
  return <MiReservaEnVivo inicial={await consultarMiReserva(codigo)} />;
}

export default function PaginaDeMiReserva({ params }: { params: Parametros }) {
  return (
    <>
      <EncabezadoDeSeccion
        titulo="Tu reserva"
        descripcion="Muestra el código en el local. Lo que ves se actualiza solo."
        accion={<Link href="/inicio/mis-reservas" className="font-bold text-capitan underline underline-offset-2">Ver mis reservas</Link>}
      />
      <Suspense fallback={<CargaDeContenido texto="Cargando tu reserva…" />}>
        <ReservaCargada parametros={params} />
      </Suspense>
    </>
  );
}
