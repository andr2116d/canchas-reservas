"use client";

import { useState } from "react";
import { useAvisar } from "@/compartido/ui/avisos-flotantes";
import type { MedioEnLinea, ResultadoDelPago, VistaDelPago } from "../servicios/pago.api";
import { erroresDelPlan, mediosEnLinea, type ParteDelPlan, partesDelPlan } from "../utilidades/plan-de-pago";
import { comprobanteDelPedido, revisarBoletaSinDocumento } from "../utilidades/comprobante-del-plan";
import { erroresAntesDePagar, mensajeDelPlan, pagoPideOtroCorreo } from "../utilidades/revision-del-pago";
import { type ContextoDelCobro, cobrarParte } from "./cobrar-parte";
import { type EstadoDeLaParte, cobrarPlan } from "./cobrar-plan";
import { useQrPorPagar } from "./use-qr-por-pagar";
import { useCheckoutDelPago } from "./use-checkout-del-pago";
import { usePlanElegido } from "./use-plan-elegido";
import { useVistaDelPago } from "./use-vista-del-pago";

export { pagoPideOtroCorreo } from "../utilidades/revision-del-pago";
export type { PlanElegido } from "./use-plan-elegido";

/** Anota como cobrada cada parte que se aprueba, además de mostrar su avance. */
function seguirLoCobrado(partes: ParteDelPlan[], avanzar: (parte: ParteDelPlan, estado: EstadoDeLaParte) => void) {
  const cobradas: ParteDelPlan[] = [];
  const alAvanzar = (medio: MedioEnLinea, nuevo: EstadoDeLaParte) => {
    const parte = partes.find((una) => una.medio === medio) ?? { medio, monto: "0.00" };
    avanzar(parte, nuevo);
    if (nuevo === "PAGADA") cobradas.push(parte);
  };
  return { cobradas, alAvanzar };
}

/** Cómo terminó el QR: confirmado, o el motivo si venció. */
function avisoDelQr(resultado: ResultadoDelPago | { error: string }) {
  if ("error" in resultado) return { error: resultado.error };
  if (resultado.aprobado) return { aviso: resultado.estado === "CONFIRMADA" ? "Pago recibido: tu reserva está confirmada." : "Pago con QR recibido." };
  return { error: resultado.mensaje ?? "El QR no se pagó." };
}

/** Lo que se ve mientras se paga: el estado de cada medio, si espera al banco y los errores. */
function useEstadoDelPago() {
  const [estados, setEstados] = useState<Partial<Record<MedioEnLinea, { estado: EstadoDeLaParte; monto: string }>>>({});
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);
  const [verificando, setVerificando] = useState(false);
  const [vuelta, setVuelta] = useState(0);
  /** Lo cobrado en esta visita, para mostrarlo aunque ya no esté en el plan. */
  const [cobradas, setCobradas] = useState<ParteDelPlan[]>([]);
  const avanzar = ({ medio, monto }: ParteDelPlan, estado: EstadoDeLaParte) => setEstados((actuales) => ({ ...actuales, [medio]: { estado, monto } }));
  const recargar = () => setVuelta((n) => n + 1);
  return { estados, setEstados, avanzar, errores, setErrores, enviando, setEnviando, verificando, setVerificando, vuelta, recargar, cobradas, setCobradas };
}

/** Calcula las partes, el comprobante por defecto y los errores del reparto según la vista actual. */
function derivarPlan(eleccion: ReturnType<typeof usePlanElegido>, vista?: VistaDelPago) {
  const falta = vista ? vista.falta[eleccion.plan.objetivo] : "0.00";
  const conQr = Boolean(vista?.conQr);
  const medios = eleccion.plan.medios.filter((medio) => mediosEnLinea(conQr).includes(medio));
  const partes = partesDelPlan(medios, eleccion.plan.montos, falta, conQr);
  const invitada = vista?.invitada === true;
  const puede = revisarBoletaSinDocumento("BOLETA_SIN_DOCUMENTO", partes, vista?.boletaSinDocumentoHasta).disponible;
  const tipo = !eleccion.comprobanteTocado && invitada
    ? (puede ? "BOLETA_SIN_DOCUMENTO" : "BOLETA_IDENTIFICADA")
    : eleccion.plan.comprobante.tipo;
  const plan = { ...eleccion.plan, medios, comprobante: { ...eleccion.plan.comprobante, tipo } };
  const boletaSinDocumento = revisarBoletaSinDocumento(plan.comprobante.tipo, partes, vista?.boletaSinDocumentoHasta);
  const restantes = vista ? Math.max(0, vista.maximoDeCobros - vista.cobrosAprobados) : 0;
  const erroresDelReparto = vista && falta !== "0.00" ? erroresDelPlan(partes, { ...vista, restantes }) : {};
  const otroCorreo = !!vista && pagoPideOtroCorreo(vista);
  const correo = otroCorreo ? plan.correo.trim().toLowerCase() : (vista?.correo ?? "");
  return { plan, falta, partes, invitada, boletaSinDocumento, restantes, erroresDelReparto, otroCorreo, correo };
}

type AvisoDelPago = ReturnType<typeof mensajeDelPlan>;

/** Conserva cada cobro confirmado aunque se interrumpa el resto del plan. */
async function cobrarLoElegido(contexto: ContextoDelCobro, partes: ParteDelPlan[], {
  estado, eleccion, mostrar,
}: { estado: ReturnType<typeof useEstadoDelPago>; eleccion: ReturnType<typeof usePlanElegido>; mostrar: (aviso: AvisoDelPago) => void }) {
  estado.setEnviando(true);
  estado.setEstados({});
  const { cobradas, alAvanzar } = seguirLoCobrado(partes, estado.avanzar);
  try {
    const final = await cobrarPlan(partes, {
      cobrarParte: (parte) => cobrarParte(parte, contexto),
      alAvanzar: (medio, avance) => { if (contexto.sigueActivo?.()) alAvanzar(medio, avance); },
    });
    if (contexto.sigueActivo?.()) mostrar(mensajeDelPlan(final));
  } catch {
    if (contexto.sigueActivo?.()) mostrar({ error: "No se pudo continuar el pago. Revisa lo que falta antes de intentarlo de nuevo." });
  } finally {
    estado.setEnviando(false);
    estado.setVerificando(false);
    eleccion.olvidarCodigos();
    estado.setCobradas((anteriores) => [...anteriores, ...cobradas]);
    eleccion.quitarMedios(cobradas.map(({ medio }) => medio));
  }
}

/**
 * El pago en línea con un solo botón: se elige el adelanto o el total y cómo repartirlo entre
 * tarjeta, Yape y QR; al pagar se cobra cada parte en orden y se detiene en la que falle. Lo ya
 * cobrado queda; el QR, al final, espera que se escanee y se pregunta solo si ya se pagó.
 */
export function usePagoEnLinea(codigo: string, alActualizar?: () => void) {
  const avisar = useAvisar();
  const checkout = useCheckoutDelPago(codigo);
  const estado = useEstadoDelPago();
  const { vista, error, setError } = useVistaDelPago(codigo, estado.vuelta);
  const eleccion = usePlanElegido(() => {
    estado.setErrores({});
    setError(undefined);
  });
  const { datos } = eleccion;
  const { plan, falta, partes, invitada, boletaSinDocumento, restantes, erroresDelReparto, otroCorreo, correo } = derivarPlan(eleccion, vista);
  const mostrar = ({ aviso, error: motivo, errores }: AvisoDelPago) => {
    if (aviso) {
      avisar(aviso);
      alActualizar?.();
    }
    setError(motivo);
    if (errores) estado.setErrores(errores);
    estado.recargar();
  };
  useQrPorPagar(codigo, !!vista?.qrEnCurso || estado.estados.BILLETERA?.estado === "ESPERANDO_QR", (resultado) => {
    estado.setEstados({});
    mostrar(avisoDelQr(resultado));
  });

  /** Revisa todo y cobra las partes en orden; `tokenDeDemostracion` simula la respuesta sin Culqi. */
  async function pagar(tokenDeDemostracion = "") {
    if (!vista || estado.enviando) return;
    const encontrados = erroresAntesDePagar(plan, datos, vista, { ...erroresDelReparto, ...(boletaSinDocumento.error && { boletaSinDocumento: boletaSinDocumento.error }) });
    if (Object.keys(encontrados).length) return estado.setErrores(encontrados);
    const senal = checkout.iniciarPlan();
    if (!senal) return;
    setError(undefined);
    const llave = vista.credenciales?.llavePublica;
    const contexto: ContextoDelCobro = {
      codigo, vista, objetivo: plan.objetivo, acepta: plan.acepta, correo, otroCorreo, datos,
      comprobante: falta === "0.00" ? {} : comprobanteDelPedido(plan.comprobante, invitada),
      tokenDeDemostracion, alVerificar: () => estado.setVerificando(true),
      abrirFormulario: llave ? (parte) => checkout.abrir(parte, { partes, llave, correo, conQr: Boolean(vista.conQr) }) : undefined,
      sigueActivo: () => !senal.aborted,
    };
    // Sin nada por cobrar (lo cubre el crédito), se confirma con una sola llamada sin medio que cobrar.
    const aCobrar: ParteDelPlan[] = falta === "0.00" ? [{ medio: "TARJETA", monto: "0.00" }] : partes;
    await cobrarLoElegido(contexto, aCobrar, { estado, eleccion, mostrar }).finally(checkout.terminarPlan);
  }

  return { ...estado, vista, error, plan, datos, partes, falta, restantes, repartoValido: Object.keys(erroresDelReparto).length === 0, erroresDelReparto, boletaSinDocumento, otroCorreo, cambiar: eleccion.cambiar, cambiarDatos: eleccion.cambiarDatos, pagar, checkout };
}
