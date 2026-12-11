"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { destinoConTurno, turnoDeLaDireccion } from "./turno-elegido";

/**
 * Lleva a su panel, o a confirmar el turno de la dirección, a quien ya tiene sesión. Lee el turno
 * en el navegador para que la ventana sobre la página no dependa de la búsqueda de la dirección.
 */
export function IrAlDestinoConElTurno({ destino }: { destino: string }) {
  const router = useRouter();
  useEffect(() => router.replace(destinoConTurno(destino, turnoDeLaDireccion())), [router, destino]);
  return null;
}
