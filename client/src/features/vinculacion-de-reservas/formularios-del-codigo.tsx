"use client";

import { useState } from "react";
import { digitosHasta } from "@/compartido/formulario/filtros-de-entrada";
import type { Canal, EstadoDeVinculacion } from "./use-vincular-reservas";

type Props = {
  estado: EstadoDeVinculacion;
  enviado?: Canal;
  enviando: boolean;
  enviar: (canal: Canal, contacto: string) => void;
  confirmar: (codigo: string) => void;
};

export const ACCION_DE_VINCULACION = "w-fit rounded-full bg-capitan px-5 py-2 font-bold text-cancha disabled:opacity-60";
export const CAMPO_DE_VINCULACION = "w-full max-w-sm rounded-xl border border-grava bg-white px-3 py-2 text-cancha";

export function FormulariosDelCodigo({ estado, enviado, enviando, enviar, confirmar }: Props) {
  const [alternativo, elegirAlternativo] = useState(false);
  const [escrito, fijarEscrito] = useState("");
  const [codigo, fijarCodigo] = useState("");
  const canal = estado.usarWhatsapp && !alternativo ? "WHATSAPP" : "CORREO";
  const whatsapp = canal === "WHATSAPP";
  return (
    <>
      <form aria-label="Pedir código" className="grid gap-2" onSubmit={(evento) => {
        evento.preventDefault();
        enviar(canal, escrito.trim());
      }}>
        <label htmlFor="contacto-de-la-reserva">{whatsapp ? "Celular de la reserva" : "Correo de la reserva"}</label>
        <input className={CAMPO_DE_VINCULACION} id="contacto-de-la-reserva" required value={escrito}
          type={whatsapp ? "tel" : "email"} maxLength={whatsapp ? 9 : 254} autoComplete="off"
          onChange={(evento) => fijarEscrito(whatsapp ? digitosHasta(9)(evento.target.value) : evento.target.value)} />
        <button className={ACCION_DE_VINCULACION} disabled={enviando}>
          {enviado === canal ? "Reenviar código" : whatsapp ? "Enviar por WhatsApp" : "Enviar por correo"}
        </button>
        {estado.usarWhatsapp && estado.usarCorreo && (
          <button className="w-fit underline" type="button" onClick={() => {
            elegirAlternativo(!alternativo);
            fijarEscrito("");
          }}>{whatsapp ? "Usar correo de respaldo" : "Usar WhatsApp"}</button>
        )}
      </form>
      {enviado && (
        <form aria-label="Confirmar código" className="grid gap-2" onSubmit={(evento) => {
          evento.preventDefault();
          confirmar(codigo);
        }}>
          <label htmlFor="codigo-de-vinculacion">Código de seis dígitos</label>
          <input className={CAMPO_DE_VINCULACION} id="codigo-de-vinculacion" inputMode="numeric"
            autoComplete="one-time-code" value={codigo} pattern="[0-9]{6}" required
            onChange={(evento) => fijarCodigo(digitosHasta(6)(evento.target.value))} />
          <p role="status">Enviamos el código por {enviado === "CORREO" ? "correo" : "WhatsApp"}. Vence en 10 minutos.</p>
          <button className={ACCION_DE_VINCULACION} disabled={enviando}>Vincular reservas</button>
        </form>
      )}
    </>
  );
}
