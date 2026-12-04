import type { DatosDeLosMedios } from "../hooks/cobrar-parte";
import type { ResultadoDelPlan } from "../hooks/cobrar-plan";
import type { PlanElegido } from "../hooks/use-plan-elegido";
import type { VistaDelPago } from "../servicios/pago.api";
import { errorDelCorreoDelPago, pideOtroCorreo } from "./correo-del-pago";
import { erroresDeLaFactura } from "./factura-del-pago";
import { erroresDelPlan, partesDelPlan } from "./plan-de-pago";
import { erroresDeLaTarjeta } from "./tarjeta";
import { erroresDeYape } from "./yape";

const ACEPTAR = "Acepta la regla de cancelación de esta reserva.";

/** Con Culqi, si el correo de la cuenta pasa del largo que acepta, el pago pide otro. */
export const pagoPideOtroCorreo = (vista: VistaDelPago) => pideOtroCorreo(vista.correo, vista.largoMaximoDelCorreo);

/** Los errores del plan y de los datos de cada medio elegido, con las reglas del server y de Culqi. */
export function erroresAntesDePagar(plan: PlanElegido, datos: DatosDeLosMedios, vista: VistaDelPago): Record<string, string> {
  const falta = vista.falta[plan.objetivo];
  const encontrados: Record<string, string> = {};
  if (!plan.acepta) encontrados.aceptaCondiciones = ACEPTAR;
  if (falta === "0.00") return encontrados;
  const restantes = vista.maximoDeCobros - vista.cobrosAprobados;
  Object.assign(encontrados, erroresDelPlan(partesDelPlan(plan.medios, plan.montos, falta), { ...vista, restantes }));
  const correo = pagoPideOtroCorreo(vista) ? errorDelCorreoDelPago(plan.correo, vista.largoMaximoDelCorreo) : undefined;
  if (correo) encontrados.correo = correo;
  Object.assign(encontrados, erroresDeLaFactura(plan.factura));
  if (!vista.credenciales) return encontrados;
  if (plan.medios.includes("TARJETA")) Object.assign(encontrados, erroresDeLaTarjeta(datos.tarjeta, new Date()));
  if (plan.medios.includes("YAPE")) Object.assign(encontrados, erroresDeYape(datos.yape));
  return encontrados;
}

/** El texto que confirma lo recibido o explica dónde se detuvo el pago. */
export function mensajeDelPlan(final: ResultadoDelPlan): { aviso?: string; error?: string; errores?: Record<string, string> } {
  if (final.tipo === "completo") return { aviso: final.confirmada ? "Pago recibido: tu reserva está confirmada." : "Pago recibido." };
  if (final.tipo === "rechazada") return { error: final.mensaje };
  if (final.tipo === "invalida") {
    // El monto que rechaza el server es el de la parte que se cobraba: se muestra junto a ese medio.
    const { monto, ...otros } = final.errores;
    const errores = monto ? { ...otros, [final.medio]: monto } : otros;
    return { error: Object.keys(errores).length ? undefined : final.mensaje, errores };
  }
  return {};
}
