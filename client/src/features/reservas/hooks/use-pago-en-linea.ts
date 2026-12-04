"use client";

import { useEffect, useState } from "react";
import { useAvisar } from "@/compartido/ui/avisos-flotantes";
import { enSoles } from "@/compartido/ui/textos-del-local";
import { consultarPago, pagarReserva, type MedioEnLinea, type ObjetivoDelPago, type RespuestaDelPago, type VistaDelPago } from "../servicios/pago.api";
import { errorDelCorreoDelPago, pideOtroCorreo } from "../utilidades/correo-del-pago";
import { esLaUltimaParte, validarParte } from "../utilidades/parte-del-pago";
import { seguirConElBanco } from "./seguir-con-el-banco";

const ACEPTAR = "Acepta la regla de cancelación de esta reserva.";

/** Qué se paga y cómo: el objetivo, el medio, el monto de esta parte y la aceptación. */
export interface EleccionDelPago {
  objetivo: ObjetivoDelPago;
  medio: MedioEnLinea;
  monto: string;
  acepta: boolean;
  /** Otro correo solo para este pago, si el de la cuenta no lo acepta la pasarela. */
  correo: string;
}

/** El token de la pasarela para esta parte, o por qué no se pudo crear. */
export type CredencialDelPago = { tipo: "token"; token: string; dispositivo?: string } | { tipo: "error"; mensaje: string };

/** Lo que falta pagar, pedido de nuevo con cada `vuelta`; al llegar, propone pagar todo lo que falta. */
function useVistaDelPago(codigo: string, vuelta: number, alLlegar: (vista: VistaDelPago) => void) {
  const [vista, setVista] = useState<VistaDelPago>();
  const [error, setError] = useState<string>();
  useEffect(() => {
    let vigente = true;
    void consultarPago(codigo).then((resultado) => {
      if (!vigente) return;
      if (resultado.tipo === "error") return setError(resultado.mensaje);
      setVista(resultado.vista);
      alLlegar(resultado.vista);
    });
    return () => {
      vigente = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `alLlegar` solo llena el formulario: no se vuelve a pedir si cambia
  }, [codigo, vuelta]);
  return { vista, error, setError };
}

/** Con Culqi, si el correo de la cuenta pasa del largo que acepta, el pago pide otro. */
export const pagoPideOtroCorreo = (vista: VistaDelPago) => pideOtroCorreo(vista.correo, vista.largoMaximoDelCorreo);

/** Los errores de la elección antes de enviarla, con las mismas reglas del server. */
function erroresDeLaEleccion(eleccion: EleccionDelPago, monto: string, falta: string, vista: VistaDelPago): Record<string, string> {
  const encontrados: Record<string, string> = {};
  if (!eleccion.acepta) encontrados.aceptaCondiciones = ACEPTAR;
  const correo = falta !== "0.00" && pagoPideOtroCorreo(vista) ? errorDelCorreoDelPago(eleccion.correo, vista.largoMaximoDelCorreo) : undefined;
  if (correo) encontrados.correo = correo;
  const parte = falta !== "0.00" ? validarParte({ monto, medio: eleccion.medio, falta, maximoConYape: vista.maximoConYape }) : undefined;
  if (parte) encontrados.monto = parte;
  return encontrados;
}

/** Muestra los errores de un pago no enviado, el motivo de un rechazo o el aviso de lo recibido. */
function mostrarRespuesta(
  respuesta: RespuestaDelPago,
  { monto, avisar, setErrores, setError }: { monto: string; avisar: (texto: string) => void; setErrores: (errores: Record<string, string>) => void; setError: (error?: string) => void },
) {
  if (respuesta.tipo === "error") {
    setErrores(respuesta.errores);
    return setError(Object.keys(respuesta.errores).length ? undefined : respuesta.mensaje);
  }
  const { resultado } = respuesta;
  if (!resultado.aprobado) setError(resultado.mensaje ?? "El pago no se aprobó. Inténtalo otra vez.");
  else avisar(resultado.estado === "CONFIRMADA" ? "Pago recibido: tu reserva está confirmada." : `Pago de ${enSoles(monto)} recibido.`);
}

/**
 * Lo que falta pagar de la reserva y el pago de una parte: valida como el server, crea el token de
 * la pasarela, lo envía y, si el banco lo pide, verifica la tarjeta. Tras cada respuesta vuelve a
 * pedir lo que falta. Un rechazo se puede reintentar.
 */
export function usePagoEnLinea(codigo: string) {
  const avisar = useAvisar();
  const [eleccion, setEleccion] = useState<EleccionDelPago>({ objetivo: "ADELANTO", medio: "TARJETA", monto: "", acepta: false, correo: "" });
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);
  const [verificando, setVerificando] = useState(false);
  const [vuelta, setVuelta] = useState(0);
  const { vista, error, setError } = useVistaDelPago(codigo, vuelta, (llegada) => setEleccion((actual) => ({ ...actual, monto: llegada.falta[actual.objetivo] })));
  const falta = vista ? vista.falta[eleccion.objetivo] : "0.00";
  const fijo = !!vista && esLaUltimaParte(vista);
  const monto = fijo ? falta : eleccion.monto;
  const otroCorreo = !!vista && pagoPideOtroCorreo(vista);
  const correoDelPago = otroCorreo ? eleccion.correo.trim().toLowerCase() : (vista?.correo ?? "");

  function cambiar(cambios: Partial<EleccionDelPago>) {
    setEleccion((actual) => ({ ...actual, ...cambios, ...(cambios.objetivo && vista && { monto: vista.falta[cambios.objetivo] }) }));
    setErrores({});
    setError(undefined);
  }

  /** Revisa la elección, pide el token con `obtener` y paga; sin token no envía nada. */
  async function pagar(obtener: () => Promise<CredencialDelPago>) {
    if (!vista || enviando) return;
    const encontrados = erroresDeLaEleccion(eleccion, monto, falta, vista);
    if (Object.keys(encontrados).length) return setErrores(encontrados);
    setEnviando(true);
    setError(undefined);
    const credencial = await obtener();
    if (credencial.tipo === "error") {
      setEnviando(false);
      return setError(credencial.mensaje);
    }
    const { objetivo, medio, acepta } = eleccion;
    const { token, dispositivo } = credencial;
    const correo = otroCorreo ? correoDelPago : undefined;
    const pedido = { objetivo, medio, monto, token, dispositivo, correo, aceptaCondiciones: acepta, versionDeCondiciones: vista.condiciones.version };
    const respuesta = await pagarReserva(codigo, pedido);
    const final = await seguirConElBanco(respuesta, { codigo, vista, token, dispositivo, monto, correo: correoDelPago, otroCorreo, alVerificar: () => setVerificando(true) });
    setEnviando(false);
    setVerificando(false);
    mostrarRespuesta(final, { monto, avisar, setErrores, setError });
    if (final.tipo === "resuelto") setVuelta((anterior) => anterior + 1);
  }

  return { vista, eleccion, monto, fijo, falta, otroCorreo, correoDelPago, errores, error, enviando, verificando, cambiar, pagar };
}
