import Link from "next/link";
import { EncabezadoDeSeccion } from "@/compartido/marco/encabezado-de-seccion";
import { AutorizarVinculacion } from "@/features/vinculacion-de-reservas/autorizar-vinculacion";

export default function VinculacionesEnRecepcion() {
  return (
    <>
      <EncabezadoDeSeccion titulo="Vincular reservas anteriores"
        descripcion="Revisa el documento físico y pide la clave que aparece en Mis reservas."
        accion={<Link className="font-bold underline" href="/recepcion">Volver a Agenda</Link>} />
      <AutorizarVinculacion />
    </>
  );
}
