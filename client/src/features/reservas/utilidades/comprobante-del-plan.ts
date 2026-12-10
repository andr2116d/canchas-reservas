import { enSoles } from "@/compartido/ui/textos-del-local";
import { reglaDeRuc } from "@/compartido/formulario/regla-de-ruc";
import type { PedidoDePago } from "../servicios/pago.api";
import { aCentimos } from "./parte-del-pago";
import type { ParteDelPlan } from "./plan-de-pago";

export type TipoDeComprobante = "BOLETA_IDENTIFICADA" | "BOLETA_SIN_DOCUMENTO" | "FACTURA";

export interface ComprobanteDelPlan {
  tipo: TipoDeComprobante;
  ruc: string;
  razonSocial: string;
  direccion: string;
}

export const BOLETA_INICIAL: ComprobanteDelPlan = { tipo: "BOLETA_IDENTIFICADA", ruc: "", razonSocial: "", direccion: "" };

/** Los errores de la factura pedida, con las mismas claves que responde el server. */
export function erroresDeLaFactura(factura: ComprobanteDelPlan): Record<string, string> {
  if (factura.tipo !== "FACTURA") return {};
  const errores: Record<string, string> = {};
  const ruc = reglaDeRuc(factura.ruc);
  if (ruc) errores.facturaRuc = ruc;
  const razonSocial = factura.razonSocial.trim();
  if (!razonSocial) errores.facturaRazonSocial = "Ingresa la razón social.";
  else if (razonSocial.length < 3) errores.facturaRazonSocial = "La razón social debe tener al menos 3 caracteres.";
  return errores;
}

export type ComprobanteDelPedido = Pick<PedidoDePago, "factura" | "boletaSinDocumento">;

/** Los datos fiscales elegidos para el cobro. La boleta identificada usa los datos de la cuenta. */
export function comprobanteDelPedido(comprobante: ComprobanteDelPlan): ComprobanteDelPedido {
  if (comprobante.tipo === "BOLETA_SIN_DOCUMENTO") return { boletaSinDocumento: true };
  if (comprobante.tipo === "BOLETA_IDENTIFICADA") return {};
  const { ruc, razonSocial } = comprobante;
  const direccion = comprobante.direccion.trim();
  return { factura: { ruc: ruc.trim(), razonSocial: razonSocial.trim(), ...(direccion && { direccion }) } };
}

export function revisarBoletaSinDocumento(tipo: TipoDeComprobante, partes: ParteDelPlan[], tope?: string) {
  if (!tope) return { disponible: false };
  const limite = aCentimos(tope);
  const disponible = partes.every(({ monto }) => aCentimos(monto) <= limite);
  const error = tipo === "BOLETA_SIN_DOCUMENTO" && !disponible
    ? `Algún cobro supera ${enSoles(tope)}. Elige una boleta a tu nombre o una factura.`
    : undefined;
  return { disponible, error };
}
