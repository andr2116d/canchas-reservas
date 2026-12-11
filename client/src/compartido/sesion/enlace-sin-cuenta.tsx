"use client";

import Link from "next/link";
import { BOTON_SECUNDARIO } from "@/compartido/ui/estilos";
import { conElTurno, RUTA_SIN_CUENTA } from "./turno-elegido";
import { useTurnoDeLaDireccion } from "./use-turno-de-la-direccion";

/**
 * Cuando el usuario llegó con un turno elegido, ofrece continuar sin crear cuenta
 * desde la misma pantalla o ventana donde intentó ingresar.
 */
export function EnlaceSinCuenta({ completo = false }: { completo?: boolean }) {
  const turno = useTurnoDeLaDireccion();
  if (!turno) return null;
  const destino = conElTurno(RUTA_SIN_CUENTA, turno);
  const clase = `${BOTON_SECUNDARIO} w-full`;
  return (
    <div className="mt-4 flex flex-col gap-3 border-t border-linea pt-4">
      <p className="text-center text-xs text-grava">¿No quieres crear una cuenta ahora?</p>
      {completo ? (
        <a href={destino} className={clase}>Continuar sin crear cuenta</a>
      ) : (
        <Link href={destino} className={clase}>Continuar sin crear cuenta</Link>
      )}
    </div>
  );
}
