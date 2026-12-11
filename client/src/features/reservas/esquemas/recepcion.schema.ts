import { z } from "zod";
import { aCentimosExactos, enTextoDeSoles, haciaAbajo, haciaArriba } from "@/compartido/dinero/redondeo";
import { reglaDeMonto } from "@/compartido/formulario/regla-de-monto";
import { campoCon, camposDeDatosPersonales, reglaDeCorreoDeJugador, reglasDeDatosPersonales, TIPOS_DOCUMENTO, validarDocumento } from "@/compartido/formulario/reglas-de-datos-personales";
import { VERSION_DE_LOS_DOCUMENTOS } from "@/compartido/legal/version-de-los-documentos";
import { enSoles } from "@/compartido/ui/textos-del-local";
import type { ComprobanteDelPedido } from "../utilidades/comprobante-del-plan";

/** El alta de un cliente: el correo es opcional y, si se escribe, no puede ser del personal. */
export const esquemaDeAlta = (dominioCorporativo: string) => z.object({
  ...camposDeDatosPersonales("ajena"),
  correo: campoCon((correo) => correo.trim() ? reglaDeCorreoDeJugador(dominioCorporativo)(correo) : undefined),
  versionDelAviso: campoCon((version) => version === VERSION_DE_LOS_DOCUMENTOS ? undefined : "Confirma que informaste el aviso de privacidad."),
}).superRefine(validarDocumento("ajena"));

export const esquemaDeBusqueda = z.object({
  por: z.enum(["documento", "celular"]),
  tipoDocumento: z.enum(TIPOS_DOCUMENTO),
  numeroDocumento: z.string(),
  celular: z.string(),
}).superRefine((datos, contexto) => {
  if (datos.por === "documento") return validarDocumento("ajena")(datos, contexto);
  const mensaje = reglasDeDatosPersonales("ajena").celular(datos.celular);
  if (mensaje) contexto.addIssue({ code: "custom", path: ["celular"], message: mensaje });
});

export type DatosDeAlta = z.infer<ReturnType<typeof esquemaDeAlta>>;
export type DatosDeBusqueda = z.infer<typeof esquemaDeBusqueda>;

export const METODOS_DE_COBRO = { EFECTIVO: "Efectivo", YAPE: "Yape", PLIN: "Plin" } as const;
const EN_MONEDAS = "En efectivo usa múltiplos de 10 céntimos: no hay monedas de 1 ni de 5 céntimos.";

/** Los límites en céntimos: en efectivo, como el server, el cobro baja y la devolución sube a 10 céntimos. */
function limites(minimo: string, maximo: string, sentido: "COBRO" | "DEVOLUCION", efectivo: boolean) {
  const [desde, hasta] = [aCentimosExactos(minimo), aCentimosExactos(maximo)];
  if (!efectivo) return { desde, hasta };
  if (sentido === "DEVOLUCION") return { desde, hasta: haciaArriba(hasta) };
  return { desde: haciaAbajo(desde), hasta: haciaAbajo(hasta) };
}

const CODIGO_YAPE = /^\d{6,10}$/;
const CODIGO_PLIN = /^(?=(?:.*\d){4})[A-Z0-9]{6,20}$/i;

export function validarCodigoDeBilletera(
  metodo: "YAPE" | "PLIN",
  numero: string,
): string | undefined {
  const limpio = numero.trim();
  if (!limpio) return "Ingresa el número de operación.";
  if (metodo === "YAPE" && !CODIGO_YAPE.test(limpio)) {
    return "En Yape el código de operación tiene entre 6 y 10 dígitos.";
  }
  if (metodo === "PLIN" && !CODIGO_PLIN.test(limpio)) {
    return "En Plin el código de operación tiene entre 6 y 20 caracteres alfanuméricos con al menos 4 dígitos.";
  }
  return undefined;
}

/**
 * Un cobro o una devolución entre `minimo` y `maximo`; `mensajeDelMinimo` reemplaza al del adelanto.
 * En efectivo solo se aceptan montos que se dan con monedas, redondeados a favor del cliente.
 */
export function esquemaDeCobro(minimo: string, maximo: string, mensajeDelMinimo?: string, sentido: "COBRO" | "DEVOLUCION" = "COBRO") {
  return z.object({
    cobrar: z.boolean(),
    monto: z.string(),
    metodo: z.enum(["", "EFECTIVO", "YAPE", "PLIN"]),
    numeroOperacion: z.string(),
    evidenciaId: z.number().int().positive().optional(),
  }).superRefine((datos, contexto) => {
    if (!datos.cobrar) return;
    const marcar = (campo: string, message: string) => contexto.addIssue({ code: "custom", path: [campo], message });
    const efectivo = datos.metodo === "EFECTIVO";
    const importe = aCentimosExactos(datos.monto);
    const vacio = /^0+(?:[.,]0{1,2})?$/.test(datos.monto.trim());
    const problema = vacio ? undefined : (reglaDeMonto(datos.monto) ?? (efectivo && importe !== haciaAbajo(importe) ? EN_MONEDAS : undefined));
    const { desde, hasta } = limites(minimo, maximo, sentido, efectivo);
    if (problema) marcar("monto", problema);
    else if (importe < desde) marcar("monto", mensajeDelMinimo ?? (minimo === maximo ? `Falta cobrar ${enSoles(enTextoDeSoles(desde - importe))}.` : `El adelanto mínimo es ${enSoles(enTextoDeSoles(desde))}.`));
    else if (importe > hasta) marcar("monto", `Corrige el monto. El máximo es ${enSoles(enTextoDeSoles(hasta))}.`);
    if (!datos.metodo) marcar("metodo", "Elige el método de pago.");
    if (datos.metodo === "YAPE" || datos.metodo === "PLIN") {
      if (sentido === "COBRO") {
        const errorCodigo = validarCodigoDeBilletera(datos.metodo, datos.numeroOperacion);
        if (errorCodigo) marcar("numeroOperacion", errorCodigo);
        if (!datos.evidenciaId) marcar("evidenciaId", "Sube la captura del comprobante de pago.");
      } else {
        const numero = datos.numeroOperacion.trim();
        if (!numero) marcar("numeroOperacion", "Ingresa el número de operación.");
        else if (numero.length > 120) marcar("numeroOperacion", "Usa como máximo 120 caracteres.");
      }
    }
  });
}

export type DatosDeCobro = z.infer<ReturnType<typeof esquemaDeCobro>>;

export function cobroParaEnviar(
  { cobrar, monto, metodo, numeroOperacion, evidenciaId }: DatosDeCobro,
  comprobante?: ComprobanteDelPedido,
) {
  if (!cobrar || !metodo) return undefined;
  return {
    monto,
    metodo,
    ...(metodo !== "EFECTIVO" && { numeroOperacion: numeroOperacion.trim() }),
    ...(metodo !== "EFECTIVO" && evidenciaId ? { evidenciaId } : {}),
    ...(comprobante ?? {}),
  };
}
