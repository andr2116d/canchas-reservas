import { enSoles } from "@/compartido/ui/textos-del-local";
import { reglaDeRuc } from "@/compartido/formulario/regla-de-ruc";
import { reglasDeDatosPersonales, type TipoDocumento } from "@/compartido/formulario/reglas-de-datos-personales";
import type { PedidoDePago } from "../servicios/pago.api";
import { aCentimos } from "./parte-del-pago";
import type { ParteDelPlan } from "./plan-de-pago";

export type TipoDeComprobante = "BOLETA_IDENTIFICADA" | "BOLETA_SIN_DOCUMENTO" | "FACTURA";

export interface ComprobanteDelPlan {
  tipo: TipoDeComprobante;
  tipoDocumento: TipoDocumento;
  numeroDocumento: string;
  ruc: string;
  razonSocial: string;
  direccion: string;
  /** Error de consulta externa que impide emitir factura (en curso, inexistente o de baja). */
  errorDeRuc?: string;
}

export const BOLETA_INICIAL: ComprobanteDelPlan = {
  tipo: "BOLETA_IDENTIFICADA",
  tipoDocumento: "DNI",
  numeroDocumento: "",
  ruc: "",
  razonSocial: "",
  direccion: "",
};

const REGLAS_PROPIAS = reglasDeDatosPersonales("propia");

/** Los errores del comprobante elegido (factura o documento de boleta en reservas sin cuenta). */
export function erroresDeLaFactura(comprobante: ComprobanteDelPlan, invitada = false): Record<string, string> {
  if (comprobante.tipo === "BOLETA_IDENTIFICADA" && invitada) {
    const error = REGLAS_PROPIAS.documento(comprobante.tipoDocumento, comprobante.numeroDocumento);
    return error ? { documentoDeBoleta: error } : {};
  }
  if (comprobante.tipo !== "FACTURA") return {};
  const errores: Record<string, string> = {};
  const ruc = reglaDeRuc(comprobante.ruc);
  if (ruc) errores.facturaRuc = ruc;
  else if (comprobante.errorDeRuc) errores.facturaRuc = comprobante.errorDeRuc;
  const razonSocial = comprobante.razonSocial.trim();
  if (!comprobante.errorDeRuc) {
    if (!razonSocial) errores.facturaRazonSocial = "Ingresa la razón social.";
    else if (razonSocial.length < 3) errores.facturaRazonSocial = "La razón social debe tener al menos 3 caracteres.";
  }
  return errores;
}

export type ComprobanteDelPedido = Pick<PedidoDePago, "factura" | "boletaSinDocumento" | "documentoDeBoleta">;

/** Los datos fiscales elegidos para el cobro. Con cuenta, la boleta identificada usa el documento registrado. */
export function comprobanteDelPedido(comprobante: ComprobanteDelPlan, invitada = false): ComprobanteDelPedido {
  if (comprobante.tipo === "BOLETA_SIN_DOCUMENTO") return { boletaSinDocumento: true };
  if (comprobante.tipo === "BOLETA_IDENTIFICADA") {
    return invitada
      ? {
          boletaSinDocumento: false,
          documentoDeBoleta: { tipo: comprobante.tipoDocumento, numero: comprobante.numeroDocumento.trim().toUpperCase() },
        }
      : {};
  }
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
