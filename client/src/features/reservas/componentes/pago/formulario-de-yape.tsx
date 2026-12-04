"use client";

import { useState } from "react";
import { BOTON_PRINCIPAL } from "@/compartido/ui/estilos";
import { enSoles } from "@/compartido/ui/textos-del-local";
import { TextoDeEnvio } from "@/compartido/ui/texto-de-envio";
import type { CredencialDelPago } from "../../hooks/use-pago-en-linea";
import { crearTokenDeYape } from "../../servicios/culqi.api";
import { CampoDePago } from "./campo-de-pago";

export interface FormularioDeYapeProps {
  llavePublica: string;
  monto: string;
  enviando: boolean;
  alPagar: (obtener: () => Promise<CredencialDelPago>) => Promise<void>;
}

interface DatosDeYape {
  celular: string;
  codigo: string;
}

function erroresDeYape({ celular, codigo }: DatosDeYape): Partial<Record<keyof DatosDeYape, string>> {
  const errores: Partial<Record<keyof DatosDeYape, string>> = {};
  if (!/^9\d{8}$/.test(celular)) errores.celular = "Ingresa el celular de tu Yape: 9 dígitos que empiezan con 9.";
  if (!/^\d{6}$/.test(codigo)) errores.codigo = "Ingresa los 6 dígitos del código de aprobación.";
  return errores;
}

/**
 * El celular y el código de aprobación de Yape, que van directo a Culqi por el monto exacto de este
 * pago. El código cambia a cada rato: tras cada intento se borra para escribir uno nuevo.
 */
export function FormularioDeYape({ llavePublica, monto, enviando, alPagar }: FormularioDeYapeProps) {
  const [yape, setYape] = useState<DatosDeYape>({ celular: "", codigo: "" });
  const [errores, setErrores] = useState<Partial<Record<keyof DatosDeYape, string>>>({});
  const cambiar = (cambios: Partial<DatosDeYape>) => {
    setYape((actual) => ({ ...actual, ...cambios }));
    setErrores({});
  };

  async function pagar() {
    const encontrados = erroresDeYape(yape);
    if (Object.keys(encontrados).length) return setErrores(encontrados);
    await alPagar(async () => {
      const token = await crearTokenDeYape(llavePublica, { ...yape, monto });
      return token.tipo === "error" ? token : { tipo: "token", token: token.id };
    });
    setYape((actual) => ({ ...actual, codigo: "" }));
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <CampoDePago id="celular-de-yape" etiqueta="Celular de tu Yape" inputMode="numeric" autoComplete="tel-national" placeholder="987654321" value={yape.celular} error={errores.celular} alCambiar={(valor) => cambiar({ celular: valor.replace(/\D/g, "").slice(0, 9) })} />
        <CampoDePago id="codigo-de-yape" etiqueta="Código de aprobación" ayuda="Lo encuentras en tu app de Yape, en «Código de aprobación»." inputMode="numeric" autoComplete="one-time-code" placeholder="123456" value={yape.codigo} error={errores.codigo} alCambiar={(valor) => cambiar({ codigo: valor.replace(/\D/g, "").slice(0, 6) })} />
      </div>
      <button type="button" onClick={() => void pagar()} disabled={enviando} className={BOTON_PRINCIPAL}>
        <TextoDeEnvio enviando={enviando} texto={`Pagar ${enSoles(monto || "0.00")} con Yape`} textoAlEnviar="Pagando…" />
      </button>
    </div>
  );
}
