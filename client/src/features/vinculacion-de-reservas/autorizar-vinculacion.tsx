"use client";

import { useState, type FormEvent } from "react";
import { enviarJson } from "@/compartido/api/enviar-json";
import { ErrorGeneral } from "@/compartido/formulario/error-general";
import { ACCION_DE_VINCULACION, CAMPO_DE_VINCULACION } from "./formularios-del-codigo";
import { mensajeDelRechazo } from "./use-vincular-reservas";

function completarVinculacion(datos: FormData) {
  return enviarJson("/api/recepcion/vinculaciones-de-reservas", "POST", {
      clave: String(datos.get("clave")).trim().toUpperCase(),
      tipoDocumento: datos.get("tipoDocumento"),
      numeroDocumento: String(datos.get("numeroDocumento")).trim().toUpperCase(),
      contacto: datos.get("contacto"),
      documentoFisicoConfirmado: datos.has("documentoFisicoConfirmado"),
    });
}

export function AutorizarVinculacion() {
  const [resultado, fijarResultado] = useState("");
  const [error, fijarError] = useState("");
  const [enviando, fijarEnvio] = useState(false);
  async function autorizar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;
    const formulario = evento.currentTarget;
    const datos = new FormData(formulario);
    fijarResultado("");
    fijarError("");
    fijarEnvio(true);
    const contacto = String(datos.get("contacto"));
    const respuesta = await completarVinculacion(datos);
    if (respuesta.tipo === "aceptado") {
      formulario.reset();
      fijarResultado(contacto === "NINGUNO" ? "Reservas vinculadas." : "Verificación autorizada en Mis reservas.");
    } else fijarError(mensajeDelRechazo(respuesta));
    fijarEnvio(false);
  }
  return (
    <form onSubmit={autorizar} className="grid max-w-xl gap-3 rounded-2xl bg-tiza p-5 text-cancha">
      <label htmlFor="clave">Clave de Mis reservas</label>
      <input className={CAMPO_DE_VINCULACION} name="clave" id="clave" required maxLength={16} autoComplete="off" />
      <label htmlFor="tipoDocumento">Tipo de documento físico</label>
      <select className={CAMPO_DE_VINCULACION} name="tipoDocumento" id="tipoDocumento">
        <option value="DNI">DNI</option><option value="CARNE_EXTRANJERIA">Carné de extranjería</option>
      </select>
      <label htmlFor="numeroDocumento">Número del documento físico</label>
      <input className={CAMPO_DE_VINCULACION} name="numeroDocumento" id="numeroDocumento" required maxLength={12} autoComplete="off" />
      <label htmlFor="contacto">Cómo completar la vinculación</label>
      <select className={CAMPO_DE_VINCULACION} name="contacto" id="contacto">
        <option value="NINGUNO">Vincular en recepción</option>
        <option value="WHATSAPP">Autorizar código al celular guardado</option>
        <option value="CORREO">Autorizar código al correo guardado</option>
        <option value="AMBOS">Autorizar WhatsApp con respaldo por correo</option>
      </select>
      <p className="text-sm">Autoriza un código solo si confirmaste que la persona usa ese contacto y que es el que dejó al reservar.</p>
      <label className="flex items-center gap-2"><input type="checkbox" name="documentoFisicoConfirmado" required /> Comparé el documento físico de quien solicita la vinculación.</label>
      <button className={ACCION_DE_VINCULACION} disabled={enviando}>Confirmar solicitud</button>
      <p role="status">{resultado}</p>
      <ErrorGeneral mensaje={error} />
    </form>
  );
}
