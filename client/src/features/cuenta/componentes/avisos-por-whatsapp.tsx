"use client";

import type { PermisoDeWhatsapp } from "../servicios/cuenta.servidor";
import { elegirAvisosPorWhatsapp } from "../servicios/cuenta.api";
import { useAccionConAviso } from "@/compartido/ui/use-accion-con-aviso";

/**
 * El jugador enciende o apaga los avisos de sus reservas por WhatsApp. Dice a qué celular llegan
 * y quién los envía, como pide la ley antes de aceptar.
 */
export function AvisosPorWhatsapp({ permiso }: { permiso: PermisoDeWhatsapp }) {
  const { estado, ejecutar } = useAccionConAviso();
  const { acepta, celular } = permiso;
  const cambiar = () =>
    ejecutar(() => elegirAvisosPorWhatsapp(!acepta), acepta ? "Ya no te escribiremos por WhatsApp." : "Te avisaremos por WhatsApp.");
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-4">
        <span id="titulo-whatsapp" className="font-bold text-tinta">Recibir por WhatsApp los avisos de mis reservas</span>
        <button
          type="button"
          role="switch"
          aria-checked={acepta}
          aria-labelledby="titulo-whatsapp"
          disabled={!celular || estado.tipo === "enviando"}
          onClick={cambiar}
          className={`relative h-8 w-14 shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-botella disabled:opacity-50 ${acepta ? "bg-botella" : "bg-linea"}`}
        >
          <span aria-hidden className={`absolute top-1 left-1 size-6 rounded-full bg-white shadow transition-transform ${acepta ? "translate-x-6" : ""}`} />
        </button>
      </div>
      {celular ? (
        <p className="text-sm text-grava">
          Te escribimos al {celular} cuando separas un turno, pagas, se acerca tu partido o cambia tu reserva. Los envía WhatsApp (Meta). Puedes
          apagarlos cuando quieras; el correo te sigue llegando.
        </p>
      ) : (
        <p className="text-sm text-grava">Agrega tu celular en Mis datos para recibir WhatsApp.</p>
      )}
      {estado.tipo === "error" && <p role="alert" className="text-sm font-medium text-error">{estado.mensaje}</p>}
    </div>
  );
}
