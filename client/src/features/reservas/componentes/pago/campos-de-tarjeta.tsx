"use client";

import { useState } from "react";
import type { DatosDeLaTarjeta } from "../../utilidades/tarjeta";
import { formatearNumero, formatearVencimiento, marcaDeLaTarjeta } from "../../utilidades/tarjeta";
import { CampoDePago } from "./campo-de-pago";
import { TarjetaAnimada } from "./tarjeta-animada";

interface CamposDeTarjetaProps {
  valor: DatosDeLaTarjeta;
  errores: Partial<Record<keyof DatosDeLaTarjeta, string>>;
  /** Lo que se paga con la tarjeta, para decirlo en el dibujo. */
  monto?: string;
  alCambiar: (tarjeta: DatosDeLaTarjeta) => void;
}

/**
 * Los datos de la tarjeta junto a su dibujo, que se llena al escribir y se da vuelta para el CVV.
 * Van directo a Culqi para crear el token: La Previa no los recibe ni los guarda.
 */
export function CamposDeTarjeta({ valor, errores, monto, alCambiar }: CamposDeTarjetaProps) {
  const [enElCvv, setEnElCvv] = useState(false);
  const esAmex = marcaDeLaTarjeta(valor.numero) === "AMEX";
  const cambiar = (cambios: Partial<DatosDeLaTarjeta>) => alCambiar({ ...valor, ...cambios });
  return (
    <fieldset className="campos-de-tarjeta">
      <legend className="plan-del-pago__pregunta">Tu tarjeta</legend>
      <TarjetaAnimada datos={valor} deEspaldas={enElCvv} monto={monto} />
      <div className="campos-de-tarjeta__campos">
        <CampoDePago id="numero-de-tarjeta" etiqueta="Número de la tarjeta" className="col-span-2" inputMode="numeric" autoComplete="cc-number" placeholder="1234 5678 9012 3456" value={valor.numero} error={errores.numero} alCambiar={(numero) => cambiar({ numero: formatearNumero(numero) })} />
        <CampoDePago id="vencimiento-de-tarjeta" etiqueta="Vence" inputMode="numeric" autoComplete="cc-exp" placeholder="MM/AA" value={valor.vencimiento} error={errores.vencimiento} alCambiar={(vencimiento) => cambiar({ vencimiento: formatearVencimiento(vencimiento) })} />
        <CampoDePago
          id="cvv-de-tarjeta" etiqueta="CVV" inputMode="numeric" autoComplete="cc-csc" placeholder={esAmex ? "1234" : "123"} value={valor.cvv} error={errores.cvv}
          onFocus={() => setEnElCvv(true)} onBlur={() => setEnElCvv(false)} alCambiar={(cvv) => cambiar({ cvv: cvv.replace(/\D/g, "").slice(0, esAmex ? 4 : 3) })}
        />
        <p className="col-span-2 text-xs text-grava">Tu banco puede pedirte una verificación. Los datos van directo a Culqi, la pasarela de pagos: La Previa no los ve ni los guarda.</p>
      </div>
    </fieldset>
  );
}
