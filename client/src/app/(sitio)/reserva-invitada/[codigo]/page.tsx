import type { Metadata } from "next";
import { Suspense } from "react";
import { consultarElClub } from "@/compartido/club/servicios/club.servidor";
import { direccionLegible } from "@/compartido/club/utilidades/direccion-legible";
import { EncabezadoDeLaReserva } from "@/compartido/reservas/encabezado-de-la-reserva";
import { sesionDeLaVisita } from "@/compartido/sesion/sesion.servidor";
import { ProveedorDeAvisos } from "@/compartido/ui/avisos-flotantes";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { ReservaInvitada } from "@/features/reservas/componentes/reserva-invitada";

export const metadata: Metadata = { title: "Tu reserva · La Previa" };

type Parametros = Promise<{ codigo: string }>;

async function ContenidoDeReservaInvitada({ parametros }: { parametros: Parametros }) {
  const [{ codigo }, club, sesion] = await Promise.all([parametros, consultarElClub(), sesionDeLaVisita()]);
  const direccion = club.local && direccionLegible(club.local.direccion);
  return (
    <ProveedorDeAvisos>
      <ReservaInvitada codigo={codigo} direccion={direccion} tieneCuentaJugador={sesion?.rol === "JUGADOR"} />
    </ProveedorDeAvisos>
  );
}

function Espera() {
  return (
    <>
      <EncabezadoDeLaReserva titulo="Tu reserva" />
      <div className="envoltura-del-sitio pb-16">
        <CargaDeContenido texto="Cargando tu reserva…" />
      </div>
    </>
  );
}

export default function PaginaDeReservaInvitada({ params }: { params: Parametros }) {
  return (
    <div className="pagina-de-la-reserva pagina-de-la-reserva--clara">
      <Suspense fallback={<Espera />}>
        <ContenidoDeReservaInvitada parametros={params} />
      </Suspense>
    </div>
  );
}
