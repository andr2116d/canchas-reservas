import type { FacturaDelPago } from "../../utilidades/factura-del-pago";
import { CampoDePago } from "./campo-de-pago";

const OPCION = "flex cursor-pointer flex-col rounded-lg px-3 py-2.5 text-sm font-semibold text-grava transition-colors has-checked:bg-papel has-checked:text-botella has-checked:shadow-sm has-focus-visible:outline-2 has-focus-visible:outline-botella";

interface ComprobanteDelPagoProps {
  factura: FacturaDelPago;
  errores: Record<string, string>;
  alCambiar: (factura: FacturaDelPago) => void;
}

/** Boleta a nombre de quien paga o factura para una empresa, con su RUC, razón social y dirección. */
export function ComprobanteDelPago({ factura, errores, alCambiar }: ComprobanteDelPagoProps) {
  const cambiar = (cambios: Partial<FacturaDelPago>) => alCambiar({ ...factura, ...cambios });
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1.5 text-sm font-semibold text-tinta">Comprobante</legend>
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-linea/60 p-1">
        <label className={OPCION}>
          <input type="radio" name="comprobante" checked={!factura.pedida} onChange={() => cambiar({ pedida: false })} className="sr-only" />
          <span>Boleta a mi nombre</span>
          <span className="text-xs font-normal">Con tu DNI o carné de extranjería.</span>
        </label>
        <label className={OPCION}>
          <input type="radio" name="comprobante" checked={factura.pedida} onChange={() => cambiar({ pedida: true })} className="sr-only" />
          <span>Factura para una empresa</span>
          <span className="text-xs font-normal">Con el RUC de la empresa.</span>
        </label>
      </div>
      {factura.pedida && (
        <div className="grid gap-3 sm:grid-cols-[10rem_minmax(0,1fr)]">
          <CampoDePago id="ruc-de-la-factura" etiqueta="RUC" inputMode="numeric" placeholder="20123456789" value={factura.ruc} error={errores.facturaRuc} alCambiar={(ruc) => cambiar({ ruc: ruc.replace(/\D/g, "").slice(0, 11) })} />
          <CampoDePago id="razon-social-de-la-factura" etiqueta="Razón social" autoComplete="organization" value={factura.razonSocial} error={errores.facturaRazonSocial} alCambiar={(razonSocial) => cambiar({ razonSocial: razonSocial.slice(0, 150) })} />
          <CampoDePago id="direccion-de-la-factura" etiqueta="Dirección fiscal (opcional)" className="sm:col-span-2" value={factura.direccion} error={errores.facturaDireccion} alCambiar={(direccion) => cambiar({ direccion: direccion.slice(0, 150) })} />
        </div>
      )}
      <p className="text-xs text-grava">Al confirmarse el pago puedes descargar tu comprobante electrónico en esta reserva.</p>
    </fieldset>
  );
}
