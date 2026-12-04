"use client";

import { useState } from "react";
import { BOTON_PRINCIPAL } from "@/compartido/ui/estilos";
import { enSoles } from "@/compartido/ui/textos-del-local";
import { TextoDeEnvio } from "@/compartido/ui/texto-de-envio";
import type { CredencialDelPago } from "../../hooks/use-pago-en-linea";
import { crearTokenDeTarjeta } from "../../servicios/culqi.api";
import { huellaDelDispositivo } from "../../servicios/verificacion-del-banco";
import { type DatosDeLaTarjeta, erroresDeLaTarjeta, formatearNumero, formatearVencimiento, marcaDeLaTarjeta } from "../../utilidades/tarjeta";
import { CampoDePago } from "./campo-de-pago";

export interface FormularioDeTarjetaProps {
  llavePublica: string;
  correo: string;
  monto: string;
  enviando: boolean;
  verificando: boolean;
  alPagar: (obtener: () => Promise<CredencialDelPago>) => Promise<void>;
}

const VACIA: DatosDeLaTarjeta = { numero: "", vencimiento: "", cvv: "" };

/**
 * Los datos de la tarjeta, que van directo a Culqi para crear el token: La Previa no los recibe ni
 * los guarda. Tras cada intento se borra el CVV.
 */
export function FormularioDeTarjeta({ llavePublica, correo, monto, enviando, verificando, alPagar }: FormularioDeTarjetaProps) {
  const [tarjeta, setTarjeta] = useState(VACIA);
  const [errores, setErrores] = useState<Partial<Record<keyof DatosDeLaTarjeta, string>>>({});
  const esAmex = marcaDeLaTarjeta(tarjeta.numero) === "AMEX";
  const cambiar = (cambios: Partial<DatosDeLaTarjeta>) => {
    setTarjeta((actual) => ({ ...actual, ...cambios }));
    setErrores({});
  };

  async function pagar() {
    const encontrados = erroresDeLaTarjeta(tarjeta, new Date());
    if (Object.keys(encontrados).length) return setErrores(encontrados);
    await alPagar(async () => {
      const token = await crearTokenDeTarjeta(llavePublica, { ...tarjeta, correo });
      if (token.tipo === "error") return token;
      return { tipo: "token", token: token.id, dispositivo: await huellaDelDispositivo(llavePublica) };
    });
    setTarjeta((actual) => ({ ...actual, cvv: "" }));
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-[minmax(0,1fr)_7rem_6rem]">
        <CampoDePago id="numero-de-tarjeta" etiqueta="Número de la tarjeta" className="col-span-2 sm:col-span-1" inputMode="numeric" autoComplete="cc-number" placeholder="1234 5678 9012 3456" value={tarjeta.numero} error={errores.numero} alCambiar={(valor) => cambiar({ numero: formatearNumero(valor) })} />
        <CampoDePago id="vencimiento-de-tarjeta" etiqueta="Vence" inputMode="numeric" autoComplete="cc-exp" placeholder="MM/AA" value={tarjeta.vencimiento} error={errores.vencimiento} alCambiar={(valor) => cambiar({ vencimiento: formatearVencimiento(valor) })} />
        <CampoDePago id="cvv-de-tarjeta" etiqueta="CVV" inputMode="numeric" autoComplete="cc-csc" placeholder={esAmex ? "1234" : "123"} value={tarjeta.cvv} error={errores.cvv} alCambiar={(valor) => cambiar({ cvv: valor.replace(/\D/g, "").slice(0, esAmex ? 4 : 3) })} />
      </div>
      <p className="text-xs text-grava">Los datos de tu tarjeta van directo a Culqi, la pasarela de pagos: La Previa no los ve ni los guarda.</p>
      <p aria-live="polite" className="text-sm font-semibold text-botella empty:hidden">
        {verificando ? "Tu banco pide confirmar la compra: sigue los pasos en su ventana." : ""}
      </p>
      <button type="button" onClick={() => void pagar()} disabled={enviando} className={BOTON_PRINCIPAL}>
        <TextoDeEnvio enviando={enviando} texto={`Pagar ${enSoles(monto || "0.00")} con tarjeta`} textoAlEnviar={verificando ? "Esperando a tu banco…" : "Pagando…"} />
      </button>
    </div>
  );
}
