"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { reglaDeCorreo, reglaDeCorreoDeJugador, reglasDeDatosPersonales } from "@/compartido/formulario/reglas-de-datos-personales";
import { VERSION_DE_LOS_DOCUMENTOS } from "@/compartido/legal/version-de-los-documentos";
import { pedirCodigoInvitado, separarComoInvitado, verificarCodigoInvitado } from "../servicios/reserva-invitada.api";
import type { OtraCanchaLibre } from "../servicios/reservas";
import type { DatosDelInvitado } from "../componentes/pasos-de-reserva-invitada";

export interface PedidoBaseInvitado {
  canchaId: number;
  fecha: string;
  desde: string;
  turnos?: number;
  precio: string;
  adelanto: string;
  adicionales: number[];
}

const REGLAS = reglasDeDatosPersonales("propia");
const DATOS_VACIOS: DatosDelInvitado = { nombres: "", apellidos: "", fechaNacimiento: "", celular: "" };

function validarDatos(datos: DatosDelInvitado): Record<string, string> {
  const errores: Record<string, string> = {};
  const nombres = REGLAS.nombres(datos.nombres);
  const apellidos = REGLAS.apellidos(datos.apellidos);
  const fecha = REGLAS.fechaNacimiento(datos.fechaNacimiento);
  const celular = REGLAS.celular(datos.celular);
  if (nombres) errores.nombres = nombres;
  if (apellidos) errores.apellidos = apellidos;
  if (fecha) errores.fechaNacimiento = fecha;
  if (celular) errores.celular = celular;
  return errores;
}

function useEstadoInvitado() {
  const [correo, setCorreo] = useState("");
  const [solicitudId, setSolicitudId] = useState<string | null>(null);
  const [codigo, setCodigo] = useState("");
  const [verificado, setVerificado] = useState(false);
  const [datos, setDatos] = useState<DatosDelInvitado>(DATOS_VACIOS);
  const [acepta, setAcepta] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [errorGeneral, setErrorGeneral] = useState<string>();
  const [errores, setErrores] = useState<Record<string, string | undefined>>({});
  const [otrasCanchas, setOtrasCanchas] = useState<OtraCanchaLibre[]>();
  const limpiar = () => { setErrores({}); setErrorGeneral(undefined); };
  return { correo, setCorreo, solicitudId, setSolicitudId, codigo, setCodigo, verificado, setVerificado, datos, setDatos, acepta, setAcepta, enviando, setEnviando, errorGeneral, setErrorGeneral, errores, setErrores, otrasCanchas, setOtrasCanchas, limpiar };
}

function aplicarRechazo(
  s: ReturnType<typeof useEstadoInvitado>,
  errores: Record<string, string>,
  mensaje: string,
) {
  s.setErrores(errores);
  if (!Object.keys(errores).length) s.setErrorGeneral(mensaje);
}

function armarPedido(pedido: PedidoBaseInvitado, datos: DatosDelInvitado) {
  return {
    ...pedido,
    nombres: datos.nombres.trim(),
    apellidos: datos.apellidos.trim(),
    fechaNacimiento: datos.fechaNacimiento,
    celular: datos.celular.trim(),
    versionLegalAceptada: VERSION_DE_LOS_DOCUMENTOS,
  };
}

/** Estado y acciones en dos pasos para separar una reserva sin crear cuenta. */
export function useFormularioInvitado(pedido: PedidoBaseInvitado, recargar: () => Promise<unknown>, dominio?: string) {
  const router = useRouter();
  const s = useEstadoInvitado();

  async function pedirCodigo(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const errorCorreo = (dominio ? reglaDeCorreoDeJugador(dominio) : reglaDeCorreo)(s.correo);
    if (errorCorreo) return s.setErrores({ correo: errorCorreo });
    const desafio = String(new FormData(evento.currentTarget).get("altcha") ?? "").trim();
    if (!desafio) return s.setErrores({ desafio: "Espera a que termine la verificación y vuelve a intentarlo." });
    s.setEnviando(true);
    s.limpiar();
    const res = await pedirCodigoInvitado(s.correo.trim(), desafio);
    s.setEnviando(false);
    if (res.tipo === "enviado") return s.setSolicitudId(res.id);
    aplicarRechazo(s, res.errores, res.mensaje);
  }

  async function verificarCodigo(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!s.solicitudId) return;
    if (!/^\d{6}$/.test(s.codigo)) return s.setErrores({ codigo: "Ingresa el código de 6 dígitos." });
    s.setEnviando(true);
    s.limpiar();
    const res = await verificarCodigoInvitado(s.solicitudId, s.codigo);
    s.setEnviando(false);
    if (res.tipo === "verificado") return s.setVerificado(true);
    aplicarRechazo(s, res.errores, res.mensaje);
  }

  async function separar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!s.acepta || s.enviando) return;
    const locales = validarDatos(s.datos);
    if (Object.keys(locales).length) return s.setErrores(locales);
    s.setEnviando(true);
    s.limpiar();
    s.setOtrasCanchas(undefined);
    const res = await separarComoInvitado(armarPedido(pedido, s.datos));
    s.setEnviando(false);
    if (res.tipo === "separada") return router.push(`/reserva-invitada/${res.codigo}`);
    if (res.tipo === "montos-cambiaron") { s.setErrorGeneral(res.mensaje); return void recargar(); }
    s.setOtrasCanchas(res.otrasCanchas);
    aplicarRechazo(s, res.errores, res.mensaje);
    if (res.otrasCanchas) void recargar();
  }

  return { ...s, pedirCodigo, verificarCodigo, separar };
}
