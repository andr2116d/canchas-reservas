import Link from "next/link";
import { EncabezadoDeSeccion } from "@/compartido/marco/encabezado-de-seccion";
import { ContenidoDelJugador } from "@/compartido/sitio/marco-del-jugador";
import { MIS_RESERVAS } from "@/features/vinculacion-de-reservas/rutas-de-vinculacion";
import { VincularReservas } from "@/features/vinculacion-de-reservas/vincular-reservas";

export default function PaginaDeVinculacion() {
  return (
    <ContenidoDelJugador>
      <EncabezadoDeSeccion titulo="Vincular reservas anteriores"
        descripcion="Añade a tu historial las reservas que hiciste sin cuenta."
        accion={<Link className="inline-flex min-h-11 items-center font-bold text-capitan underline underline-offset-4" href={MIS_RESERVAS}>Volver a Mis reservas</Link>} />
      <VincularReservas />
    </ContenidoDelJugador>
  );
}
