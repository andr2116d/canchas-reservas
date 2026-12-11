"use client";

import Link from "next/link";
import type { FormEvent } from "react";
import { sumarMeses } from "@/compartido/calendario/fechas-del-calendario";
import { SelectorDeFecha } from "@/compartido/calendario/selector-de-fecha";
import { DesafioAntiBots } from "@/compartido/desafio/desafio-anti-bots";
import { ErrorGeneral } from "@/compartido/formulario/error-general";
import { EtiquetaDeCampo } from "@/compartido/formulario/etiqueta-de-campo";
import { LARGOS } from "@/compartido/formulario/reglas-de-datos-personales";
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO } from "@/compartido/ui/estilos";
import { enSoles } from "@/compartido/ui/textos-del-local";
import { TextoDeEnvio } from "@/compartido/ui/texto-de-envio";
import { CampoDePago } from "./pago/campo-de-pago";

const ENLACE_LEGAL = "font-semibold text-botella underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-botella";
const rangoDeNacimiento = (hoy: string) => ({ minimo: "1900-01-01", maximo: sumarMeses(hoy, -18 * 12) });

export interface DatosDelInvitado {
  nombres: string;
  apellidos: string;
  fechaNacimiento: string;
  celular: string;
}

interface PasoCorreoProps {
  correo: string;
  solicitudId: string | null;
  codigo: string;
  enviando: boolean;
  errorGeneral?: string;
  errores: Record<string, string | undefined>;
  alCambiarCorreo: (valor: string) => void;
  alCambiarCodigo: (valor: string) => void;
  alPedirCodigo: (evento: FormEvent<HTMLFormElement>) => void;
  alVerificarCodigo: (evento: FormEvent<HTMLFormElement>) => void;
  alReiniciarCorreo: () => void;
}

/** Paso 1: pide el correo con verificación anti-bots y valida el código de 6 dígitos. */
export function PasoVerificarCorreo(p: PasoCorreoProps) {
  if (!p.solicitudId) {
    return (
      <form onSubmit={p.alPedirCodigo} noValidate className="flex flex-col gap-3">
        <p className="text-xs font-bold tracking-[0.14em] text-botella uppercase">Paso 1 de 2 · Verifica tu correo</p>
        <p className="text-sm text-grava">Te enviaremos un código de 6 dígitos y luego el enlace privado para pagar y descargar tu comprobante.</p>
        <CampoDePago id="correo-invitado" etiqueta="Correo" type="email" autoComplete="email" maxLength={LARGOS.correo} value={p.correo} error={p.errores.correo} alCambiar={p.alCambiarCorreo} />
        <DesafioAntiBots />
        {p.errores.desafio && <p role="alert" className="text-sm font-semibold text-error">{p.errores.desafio}</p>}
        <ErrorGeneral mensaje={p.errorGeneral} />
        <button type="submit" disabled={p.enviando} className={BOTON_PRINCIPAL}>
          <TextoDeEnvio enviando={p.enviando} texto="Enviar código" textoAlEnviar="Enviando código…" />
        </button>
      </form>
    );
  }
  return (
    <form onSubmit={p.alVerificarCodigo} noValidate className="flex flex-col gap-3">
      <p className="text-xs font-bold tracking-[0.14em] text-botella uppercase">Paso 1 de 2 · Confirma tu código</p>
      <p className="text-sm text-grava">Enviamos un código de 6 dígitos a <strong className="text-tinta">{p.correo.trim()}</strong>. Vence en 10 minutos.</p>
      <CampoDePago id="codigo-invitado" etiqueta="Código de seis dígitos" inputMode="numeric" autoComplete="one-time-code" placeholder="000000" maxLength={6} value={p.codigo} error={p.errores.codigo} alCambiar={(v) => p.alCambiarCodigo(v.replace(/\D/g, "").slice(0, 6))} />
      <ErrorGeneral mensaje={p.errorGeneral} />
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={p.enviando} className={`${BOTON_PRINCIPAL} flex-1`}>
          <TextoDeEnvio enviando={p.enviando} texto="Verificar correo" textoAlEnviar="Verificando…" />
        </button>
        <button type="button" onClick={p.alReiniciarCorreo} className={BOTON_SECUNDARIO}>Cambiar correo</button>
      </div>
    </form>
  );
}

interface PasoDatosProps {
  correo: string;
  precio: string;
  adelanto: string;
  datos: DatosDelInvitado;
  acepta: boolean;
  enviando: boolean;
  errorGeneral?: string;
  errores: Record<string, string | undefined>;
  alCambiar: (cambios: Partial<DatosDelInvitado>) => void;
  alCambiarAcepta: (valor: boolean) => void;
  alSeparar: (evento: FormEvent<HTMLFormElement>) => void;
}

/** Paso 2: datos del titular mayor de 18 años, resumen de montos y aceptación legal. */
export function PasoDatosInvitado(p: PasoDatosProps) {
  return (
    <form onSubmit={p.alSeparar} noValidate className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold tracking-[0.14em] text-botella uppercase">Paso 2 de 2 · Tus datos</p>
        <span className="rounded-full bg-tiza px-2.5 py-1 text-xs font-semibold text-botella">{p.correo.trim()}</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <CampoDePago id="nombres-invitado" etiqueta="Nombres" autoComplete="given-name" maxLength={LARGOS.nombre} value={p.datos.nombres} error={p.errores.nombres} alCambiar={(nombres) => p.alCambiar({ nombres })} />
        <CampoDePago id="apellidos-invitado" etiqueta="Apellidos" autoComplete="family-name" maxLength={LARGOS.nombre} value={p.datos.apellidos} error={p.errores.apellidos} alCambiar={(apellidos) => p.alCambiar({ apellidos })} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <EtiquetaDeCampo htmlFor="fecha-invitado">Fecha de nacimiento</EtiquetaDeCampo>
          <SelectorDeFecha id="fecha-invitado" etiqueta="Fecha de nacimiento" valor={p.datos.fechaNacimiento} alCambiar={(fechaNacimiento) => p.alCambiar({ fechaNacimiento })} permitidoSegunHoy={rangoDeNacimiento} empezarPorElAnio invalido={Boolean(p.errores.fechaNacimiento)} />
          <p className="text-xs text-grava">Debes tener 18 años cumplidos.</p>
          <p aria-live="polite" className="text-sm font-medium text-error empty:hidden">{p.errores.fechaNacimiento}</p>
        </div>
        <CampoDePago id="celular-invitado" etiqueta="Celular" inputMode="numeric" autoComplete="tel-national" placeholder="9 dígitos" maxLength={LARGOS.celular} value={p.datos.celular} error={p.errores.celular} alCambiar={(v) => p.alCambiar({ celular: v.replace(/\D/g, "").slice(0, 9) })} />
      </div>
      <dl className="grid grid-cols-2 gap-2 rounded-xl bg-tiza px-3.5 py-2.5 text-sm">
        <div>
          <dt className="text-xs text-grava">Total con IGV</dt>
          <dd className="font-titular text-2xl font-black text-cancha tabular-nums">{enSoles(p.precio)}</dd>
        </div>
        <div>
          <dt className="text-xs text-grava">Adelanto mínimo</dt>
          <dd className="font-titular text-2xl font-black text-botella tabular-nums">{enSoles(p.adelanto)}</dd>
        </div>
      </dl>
      <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-linea bg-papel p-3 text-sm text-tinta">
        <input type="checkbox" checked={p.acepta} onChange={(e) => p.alCambiarAcepta(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-botella" />
        <span>
          Acepto los{" "}
          <Link href="/legal/terminos" target="_blank" rel="noopener noreferrer" className={ENLACE_LEGAL}>términos</Link>, la{" "}
          <Link href="/legal/privacidad" target="_blank" rel="noopener noreferrer" className={ENLACE_LEGAL}>política de privacidad</Link> y la{" "}
          <Link href="/legal/cancelaciones" target="_blank" rel="noopener noreferrer" className={ENLACE_LEGAL}>regla de cancelación</Link>.
        </span>
      </label>
      <ErrorGeneral mensaje={p.errorGeneral} />
      <button type="submit" disabled={!p.acepta || p.enviando} className={BOTON_PRINCIPAL}>
        <TextoDeEnvio enviando={p.enviando} texto="Separar y pasar al pago" textoAlEnviar="Separando turno…" />
      </button>
    </form>
  );
}
