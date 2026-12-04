import { redirect } from "next/navigation";
import { Suspense } from "react";
import { direccionDeLaEleccion } from "@/compartido/sitio/direccion-de-reservar";
import { leerEleccionDeLaDireccion } from "@/features/disponibilidad/utilidades/eleccion-de-la-direccion";

type Parametros = Promise<Record<string, string | string[] | undefined>>;

/** Reservar es una sola página para todos; esta dirección vieja lleva allá con lo que ya se eligió. */
async function IrAReservar({ parametros }: { parametros: Parametros }): Promise<null> {
  const valores = Object.entries(await parametros).filter((par): par is [string, string] => typeof par[1] === "string");
  redirect(direccionDeLaEleccion(leerEleccionDeLaDireccion(new URLSearchParams(valores))));
  return null;
}

export default function PaginaDeReserva({ searchParams }: PageProps<"/inicio/reservar">) {
  return (
    <Suspense fallback={null}>
      <IrAReservar parametros={searchParams} />
    </Suspense>
  );
}
