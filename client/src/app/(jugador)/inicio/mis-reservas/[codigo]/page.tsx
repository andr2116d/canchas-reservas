import type { Metadata } from "next";
import { Suspense } from "react";
import { EncabezadoDeLaReserva } from "@/compartido/reservas/encabezado-de-la-reserva";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { MiReservaEnVivo } from "@/features/reservas/componentes/mi-reserva-en-vivo";
import { consultarMiReserva } from "@/features/reservas/servicios/reservas.servidor";

export const metadata: Metadata = { title: "Tu reserva · La Previa" };

type Parametros = Promise<{ codigo: string }>;

async function ReservaCargada({ parametros }: { parametros: Parametros }) {
  const { codigo } = await parametros;
  return <MiReservaEnVivo inicial={await consultarMiReserva(codigo)} />;
}

/** Mientras llega la reserva, el mismo encabezado de los pasos y la pelota que rebota. */
function EsperaDeLaReserva() {
  return (
    <>
      <EncabezadoDeLaReserva titulo="Tu reserva" />
      <div className="envoltura-del-sitio pb-16">
        <CargaDeContenido texto="Cargando tu reserva…" />
      </div>
    </>
  );
}

export default function PaginaDeMiReserva({ params }: { params: Parametros }) {
  return (
    <div className="pagina-de-la-reserva pagina-de-la-reserva--clara">
      <Suspense fallback={<EsperaDeLaReserva />}>
        <ReservaCargada parametros={params} />
      </Suspense>
    </div>
  );
}
