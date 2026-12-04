import type { DatosDeLaTarjeta } from "../../utilidades/tarjeta";
import { formatearNumero, formatearVencimiento, marcaDeLaTarjeta } from "../../utilidades/tarjeta";
import { CampoDePago } from "./campo-de-pago";

interface CamposDeTarjetaProps {
  valor: DatosDeLaTarjeta;
  errores: Partial<Record<keyof DatosDeLaTarjeta, string>>;
  alCambiar: (tarjeta: DatosDeLaTarjeta) => void;
}

/** Los datos de la tarjeta, que van directo a Culqi para crear el token: La Previa no los recibe ni los guarda. */
export function CamposDeTarjeta({ valor, errores, alCambiar }: CamposDeTarjetaProps) {
  const esAmex = marcaDeLaTarjeta(valor.numero) === "AMEX";
  const cambiar = (cambios: Partial<DatosDeLaTarjeta>) => alCambiar({ ...valor, ...cambios });
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1 text-sm font-semibold text-tinta">Tu tarjeta</legend>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-[minmax(0,1fr)_7rem_6rem]">
        <CampoDePago id="numero-de-tarjeta" etiqueta="Número de la tarjeta" className="col-span-2 sm:col-span-1" inputMode="numeric" autoComplete="cc-number" placeholder="1234 5678 9012 3456" value={valor.numero} error={errores.numero} alCambiar={(numero) => cambiar({ numero: formatearNumero(numero) })} />
        <CampoDePago id="vencimiento-de-tarjeta" etiqueta="Vence" inputMode="numeric" autoComplete="cc-exp" placeholder="MM/AA" value={valor.vencimiento} error={errores.vencimiento} alCambiar={(vencimiento) => cambiar({ vencimiento: formatearVencimiento(vencimiento) })} />
        <CampoDePago id="cvv-de-tarjeta" etiqueta="CVV" inputMode="numeric" autoComplete="cc-csc" placeholder={esAmex ? "1234" : "123"} value={valor.cvv} error={errores.cvv} alCambiar={(cvv) => cambiar({ cvv: cvv.replace(/\D/g, "").slice(0, esAmex ? 4 : 3) })} />
      </div>
      <p className="text-xs text-grava">Los datos de tu tarjeta van directo a Culqi, la pasarela de pagos: La Previa no los ve ni los guarda.</p>
    </fieldset>
  );
}
