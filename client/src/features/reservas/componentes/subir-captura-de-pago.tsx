"use client";

import { useEffect, useId, useRef, useState, type ChangeEvent } from "react";
import { BOTON_SECUNDARIO } from "@/compartido/ui/estilos";
import { subirEvidenciaDePago } from "../servicios/evidencias.api";
import { prepararCapturaParaSubir } from "../utilidades/comprimir-captura";

interface SubirCapturaProps {
  evidenciaId?: number;
  error?: string;
  alCambiar: (evidenciaId: number | undefined) => void;
}

function useSubirCaptura(alCambiar: SubirCapturaProps["alCambiar"]) {
  const vigente = useRef<AbortController>(undefined);
  const [subiendo, setSubiendo] = useState(false);
  const [vistaPrevia, setVistaPrevia] = useState<string>();
  const [error, setError] = useState<string>();
  useEffect(() => () => vigente.current?.abort(), []);

  async function subir(archivo: File) {
    vigente.current?.abort();
    const control = new AbortController();
    vigente.current = control;
    alCambiar(undefined);
    setError(undefined);
    setVistaPrevia(undefined);
    setSubiendo(true);
    try {
      const preparada = await prepararCapturaParaSubir(archivo);
      if (control.signal.aborted) return;
      const respuesta = await subirEvidenciaDePago(preparada.imagenBase64, control.signal);
      if (control.signal.aborted) return;
      if (respuesta.tipo === "aceptado") {
        setVistaPrevia(preparada.vistaPrevia);
        alCambiar(respuesta.cuerpo.id);
      } else {
        setError(respuesta.tipo === "rechazado"
          ? Object.values(respuesta.errores)[0] ?? respuesta.mensaje
          : respuesta.mensaje);
      }
    } catch (falla) {
      if (!control.signal.aborted) setError(falla instanceof Error ? falla.message : "No se pudo procesar la captura.");
    } finally {
      if (!control.signal.aborted) setSubiendo(false);
    }
  }

  return { subiendo, vistaPrevia, error, subir };
}

/** Adjunta la foto de Yape o Plin. La revisión del abono se hace en caja. */
export function SubirCapturaDePago({ evidenciaId, error, alCambiar }: SubirCapturaProps) {
  const id = useId();
  const entrada = useRef<HTMLInputElement>(null);
  const captura = useSubirCaptura(alCambiar);
  const mensaje = captura.error ?? error;
  function elegir(evento: ChangeEvent<HTMLInputElement>) {
    const foto = evento.currentTarget.files?.[0];
    evento.currentTarget.value = "";
    if (foto) void captura.subir(foto);
  }
  return (
    <div className="grid gap-2 sm:col-span-2">
      <label htmlFor={id} className="text-sm font-semibold text-tinta">Foto del comprobante de pago</label>
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-linea bg-papel/80 p-3">
        {captura.vistaPrevia && evidenciaId && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={captura.vistaPrevia} alt="Foto del comprobante adjunto" className="h-12 w-12 rounded-lg border border-linea object-contain" />
        )}
        <button type="button" className={BOTON_SECUNDARIO} disabled={captura.subiendo}
          aria-describedby={`${id}-ayuda${mensaje ? ` ${id}-error` : ""}`}
          onClick={() => entrada.current?.click()}>
          {evidenciaId ? "Cambiar foto" : "Subir foto"}
        </button>
        <p aria-live="polite" className="text-sm text-botella empty:hidden">
          {captura.subiendo ? "Subiendo foto…" : evidenciaId ? "Foto adjunta" : ""}
        </p>
        <input ref={entrada} id={id} type="file" tabIndex={-1} className="sr-only"
          accept="image/jpeg,image/png,image/webp" disabled={captura.subiendo} onChange={elegir} />
      </div>
      <p id={`${id}-ayuda`} className="text-xs text-grava">Comprueba el abono en la cuenta del local. Adjunta solo la foto de esta operación en JPG, PNG o WebP.</p>
      {mensaje && <p id={`${id}-error`} role="alert" className="text-sm font-semibold text-error">{mensaje}</p>}
    </div>
  );
}
