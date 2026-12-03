"use client";

import Link from "next/link";
import { useState } from "react";
import { RUTA_DE_CAMBIO } from "../sesion/destino-de-sesion";

/** Recuerda a quien dejó el cambio para después que su contraseña sigue siendo temporal y cuánto le queda. */
export function AvisoDeContrasenaTemporal({ tiempoRestante }: { tiempoRestante?: string }) {
  const [visible, mostrar] = useState(true);
  if (!visible) return null;

  return (
    <div className="flex items-center justify-between gap-2 rounded-xl border border-alerta/30 bg-[#fff6dc] px-3 text-sm text-[#6B4400]">
      <p role="status" className="py-1">
        <strong className="font-bold">Sigues con una contraseña temporal.</strong>{" "}
        {tiempoRestante && <>Vence en {tiempoRestante}. </>}
        <Link href={RUTA_DE_CAMBIO} className="font-bold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-botella">
          Cambiarla ahora
        </Link>
      </p>
      <button type="button" aria-label="Descartar aviso" onClick={() => mostrar(false)}
        className="size-11 shrink-0 cursor-pointer rounded-lg text-xl hover:bg-[#FFF3D6] focus-visible:outline-2">
        <span aria-hidden="true">×</span>
      </button>
    </div>
  );
}
