"use client";

import { useCallback, useRef } from "react";
import { DesafioAntiBots } from "@/compartido/desafio/desafio-anti-bots";
import { CampoDeTexto } from "@/compartido/formulario/campo-de-texto";
import { CamposDelDocumento } from "@/compartido/formulario/campos-del-documento";
import { LARGOS } from "@/compartido/formulario/reglas-de-datos-personales";
import { TextoDeEnvio } from "@/compartido/ui/texto-de-envio";
import { type EstadoDeLaConsulta, useConsultaDelDni } from "../hooks/use-consulta-del-dni";

const MENSAJES: Partial<Record<EstadoDeLaConsulta, string>> = {
  "esperando-dni": "Escribe tu DNI y llenamos tus nombres.",
  encontrado: "Encontramos tus nombres. Revisa que sean los de tu documento.",
  "no-encontrado": "No encontramos tu DNI. Escribe tus nombres como figuran en tu documento.",
  "no-disponible": "No pudimos buscar tu DNI ahora. Escribe tus nombres como figuran en tu documento.",
  "sin-consulta": "Escribe tus nombres como figuran en tu carné.",
};

// Un campo bloqueado se ve como dato ya puesto, no como uno que falta llenar.
const BLOQUEADO = "read-only:cursor-default read-only:bg-linea/30 read-only:text-tinta";

/** Lo que dice la búsqueda del DNI, anunciado al cambiar. */
function EstadoDeLaBusqueda({ estado }: { estado: EstadoDeLaConsulta }) {
  return (
    <p aria-live="polite" className="text-sm text-grava">
      {estado === "consultando" ? (
        <TextoDeEnvio enviando texto="" textoAlEnviar="Buscando tus nombres…" />
      ) : (
        MENSAJES[estado]
      )}
    </p>
  );
}

/** Casilla para corregir los nombres que trajo la búsqueda, si no son los del documento. */
function CasillaParaCorregir({ marcada, alCambiar }: { marcada: boolean; alCambiar: (marcada: boolean) => void }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-tinta">
      <input
        type="checkbox"
        checked={marcada}
        onChange={(evento) => alCambiar(evento.target.checked)}
        className="size-5 shrink-0 accent-botella focus-visible:outline-2 focus-visible:outline-botella"
      />
      Mis nombres no son estos: quiero corregirlos
    </label>
  );
}

/**
 * El documento va primero: con un DNI se buscan los nombres y quedan bloqueados, salvo que se
 * pida corregirlos. Recepción valida la cuenta con el documento físico en el primer check-in.
 */
export function DocumentoYNombres() {
  const ancla = useRef<HTMLDivElement>(null);
  const formulario = useCallback(() => ancla.current?.closest("form"), []);
  const { estado, nombresBloqueados, corrigiendo, setCorrigiendo, desafio } = useConsultaDelDni(formulario);

  return (
    <div ref={ancla} className="flex flex-col gap-4">
      <CamposDelDocumento />
      <EstadoDeLaBusqueda estado={estado} />
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoDeTexto nombre="nombres" etiqueta="Nombres" autoComplete="given-name" maxLength={LARGOS.nombre} readOnly={nombresBloqueados} className={BLOQUEADO} />
        <CampoDeTexto nombre="apellidos" etiqueta="Apellidos" autoComplete="family-name" maxLength={LARGOS.nombre} readOnly={nombresBloqueados} className={BLOQUEADO} />
      </div>
      {estado === "encontrado" && <CasillaParaCorregir marcada={corrigiendo} alCambiar={setCorrigiendo} />}
      <p className="text-sm text-grava">
        Buscamos tu DNI en APIs Perú solo para llenar tus nombres; no guardamos lo que responde. En tu primer
        check-in, recepción verá tu documento para validar tu cuenta.
      </p>
      {desafio.activo && (
        <div className="sr-only">
          <DesafioAntiBots key={desafio.clave} />
        </div>
      )}
    </div>
  );
}
