import { reglaDeRuc } from "@/compartido/formulario/regla-de-ruc";

/** Si el comprobante va como factura a una empresa y sus datos; si no, es una boleta al titular. */
export interface FacturaDelPago {
  pedida: boolean;
  ruc: string;
  razonSocial: string;
  direccion: string;
}

export const SIN_FACTURA: FacturaDelPago = { pedida: false, ruc: "", razonSocial: "", direccion: "" };

/** Los errores de la factura pedida, con las mismas claves que responde el server. */
export function erroresDeLaFactura(factura: FacturaDelPago): Record<string, string> {
  if (!factura.pedida) return {};
  const errores: Record<string, string> = {};
  const ruc = reglaDeRuc(factura.ruc);
  if (ruc) errores.facturaRuc = ruc;
  const razonSocial = factura.razonSocial.trim();
  if (!razonSocial) errores.facturaRazonSocial = "Ingresa la razón social.";
  else if (razonSocial.length < 3) errores.facturaRazonSocial = "La razón social debe tener al menos 3 caracteres.";
  return errores;
}

/** Lo que viaja en el pedido: la empresa si se pidió factura; nada si es boleta. */
export function facturaDelPedido(factura: FacturaDelPago) {
  if (!factura.pedida) return undefined;
  const direccion = factura.direccion.trim();
  return { ruc: factura.ruc.trim(), razonSocial: factura.razonSocial.trim(), ...(direccion && { direccion }) };
}
