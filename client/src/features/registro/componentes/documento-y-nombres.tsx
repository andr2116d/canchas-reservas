"use client";

import { useCallback, useRef } from "react";
import { DesafioAntiBots } from "@/compartido/desafio/desafio-anti-bots";
import { CampoDeTexto } from "@/compartido/formulario/campo-de-texto";
import { CamposDelDocumento } from "@/compartido/formulario/campos-del-documento";
import { LARGOS } from "@/compartido/formulario/reglas-de-datos-personales";
import { TextoDeEnvio } from "@/compartido/ui/texto-de-envio";
import { type EstadoDeLaConsulta, useConsultaDelDni } from "../hooks/use-consulta-del-dni";
import { TrazoDelRegistro } from "./trazos-del-registro";

const MENSAJES: Partial<Record<EstadoDeLaConsulta, string>> = {
  "esperando-dni": "Escribe tu DNI y llenamos tus nombres.",
  encontrado: "Los trajimos de tu DNI con APIs Perú. Revisa que sean los de tu documento.",
  "no-encontrado": "No encontramos tu DNI. Escribe tus nombres como figuran en tu documento.",
  "no-disponible": "No pudimos buscar tu DNI ahora. Escribe tus nombres como figuran en tu documento.",
  "sin-consulta": "Escribe tus nombres como figuran en tu carné.",
};

// Un campo bloqueado se ve como dato ya puesto, no como uno que falta llenar.
const BLOQUEADO = "read-only:cursor-default read-only:bg-tiza read-only:pr-10";

/** Lo que dice la búsqueda del DNI, anunciado al cambiar. */
function EstadoDeLaBusqueda({ estado }: { estado: EstadoDeLaConsulta }) {
  return (
    <p aria-live="polite" className="-mt-2 text-sm text-grava">
      {estado === "consultando" ? <TextoDeEnvio enviando texto="" textoAlEnviar="Buscando tus nombres…" /> : MENSAJES[estado]}
    </p>
  );
}

/** Casilla para corregir los nombres que trajo la búsqueda, si no son los del documento. */
function CasillaParaCorregir({ marcada, alCambiar }: { marcada: boolean; alCambiar: (marcada: boolean) => void }) {
  return (
    <label className="-mt-1 flex min-h-11 w-fit cursor-pointer items-center gap-3 text-sm text-tinta">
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

const candado = (
  <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-grava">
    <TrazoDelRegistro nombre="candado" className="size-4" />
  </span>
);

/** Los nombres y apellidos; bloqueados, llevan un candado y dicen de dónde salen. */
function NombresDelDocumento({ bloqueados }: { bloqueados: boolean }) {
  const comunes = { maxLength: LARGOS.nombre, readOnly: bloqueados, className: BLOQUEADO, accesorio: bloqueados ? candado : undefined, placeholder: bloqueados ? "Se llenan con tu DNI" : undefined };
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <CampoDeTexto nombre="nombres" etiqueta="Nombres" autoComplete="given-name" {...comunes} />
      <CampoDeTexto nombre="apellidos" etiqueta="Apellidos" autoComplete="family-name" {...comunes} />
    </div>
  );
}

/** Aviso de lo que pasa en el primer check-in: a la vista, sin competir con el formulario. */
function AvisoDelCheckIn() {
  return (
    <p className="flex gap-3 rounded-xl bg-capitan/25 px-4 py-3 text-sm text-tinta">
      <TrazoDelRegistro nombre="documento" className="mt-0.5 size-5 shrink-0 text-botella" />
      <span>
        <strong className="font-semibold">Lleva tu DNI a tu primer partido.</strong>{" "}
        En el check-in, recepción lo mira para validar tu cuenta; no lo copia.
      </span>
    </p>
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
      <CamposDelDocumento enFila />
      <EstadoDeLaBusqueda estado={estado} />
      <NombresDelDocumento bloqueados={nombresBloqueados} />
      {estado === "encontrado" && <CasillaParaCorregir marcada={corrigiendo} alCambiar={setCorrigiendo} />}
      <AvisoDelCheckIn />
      {desafio.activo && (
        <div className="sr-only">
          <DesafioAntiBots key={desafio.clave} />
        </div>
      )}
    </div>
  );
}
