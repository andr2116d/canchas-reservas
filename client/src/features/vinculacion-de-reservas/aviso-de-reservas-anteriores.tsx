"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { enviarJson } from "@/compartido/api/enviar-json";
import { AVISO_DE_PRIMER_INGRESO } from "@/compartido/sesion/aviso-de-primer-ingreso";
import { VINCULAR_RESERVAS } from "./rutas-de-vinculacion";

function escuchar(cambio: () => void) {
  window.addEventListener(AVISO_DE_PRIMER_INGRESO, cambio);
  return () => window.removeEventListener(AVISO_DE_PRIMER_INGRESO, cambio);
}

function hayAviso() {
  try {
    return sessionStorage.getItem(AVISO_DE_PRIMER_INGRESO) === "1";
  } catch {
    return false;
  }
}

function omitirAviso() {
  try {
    sessionStorage.removeItem(AVISO_DE_PRIMER_INGRESO);
    window.dispatchEvent(new Event(AVISO_DE_PRIMER_INGRESO));
  } catch {
    // El navegador puede impedir el almacenamiento.
  }
}

export function AvisoDeReservasAnteriores() {
  const visible = useSyncExternalStore(escuchar, hayAviso, () => false);
  const [sugerir, fijarSugerencia] = useState(false);
  const [omitido, fijarOmitido] = useState(false);
  useEffect(() => {
    const consulta = new AbortController();
    void enviarJson<{ sugerir: boolean }>("/api/vinculaciones-de-reservas", "GET", undefined, consulta.signal)
      .then((respuesta) => {
        if (!consulta.signal.aborted && respuesta.tipo === "aceptado") fijarSugerencia(respuesta.cuerpo.sugerir);
      });
    return () => consulta.abort();
  }, []);
  const omitir = () => {
    omitirAviso();
    fijarOmitido(true);
  };
  if (omitido || (!visible && !sugerir)) return null;
  return (
    <aside className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl bg-tiza p-4 text-cancha">
      <p>{sugerir ? "Puedes recuperar reservas anteriores vinculándolas a tu cuenta." : "¿Ya reservaste sin cuenta? Puedes recuperar esas reservas."}</p>
      <Link className="font-bold underline underline-offset-4" href={VINCULAR_RESERVAS} onClick={omitir}>
        Vincular reservas anteriores
      </Link>
      <button className="underline underline-offset-4" type="button" onClick={omitir}>Ahora no</button>
    </aside>
  );
}
