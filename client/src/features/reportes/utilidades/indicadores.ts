import { enSoles } from "@/compartido/ui/textos-del-local";

export const PERIODOS = [
  { valor: "hoy", texto: "Hoy" },
  { valor: "semana", texto: "Semana" },
  { valor: "mes", texto: "Mes" },
] as const;
export type Periodo = (typeof PERIODOS)[number]["valor"];

export const INDICADORES = [
  { clave: "turnos-programados", titulo: "Turnos programados", descripcion: "Reservas pendientes de pago o validación, confirmadas, en juego, finalizadas y ausentes.", unidad: "turnos" },
  { clave: "horas-vendidas", titulo: "Horas vendidas", descripcion: "Duración de las reservas confirmadas, en juego, finalizadas y ausentes.", unidad: "minutos" },
  { clave: "cancelados-cliente", titulo: "Cancelados por el cliente", descripcion: "Reservas canceladas a pedido del cliente.", unidad: "turnos" },
  { clave: "cancelados-local", titulo: "Cancelados por falla del local", descripcion: "Reservas canceladas por una falla del local.", unidad: "turnos" },
  { clave: "turnos-expirados", titulo: "Turnos expirados", descripcion: "Reservas que vencieron sin confirmarse.", unidad: "turnos" },
  { clave: "ingreso-proyectado", titulo: "Ingreso proyectado", descripcion: "Precios guardados de las reservas confirmadas, en juego y finalizadas.", unidad: "centimos" },
  { clave: "ingreso-cobrado", titulo: "Ingreso cobrado", descripcion: "Dinero recibido por adelantos y saldos menos devoluciones entregadas en el período. El redondeo en efectivo va aparte.", unidad: "centimos" },
  { clave: "saldo-por-cobrar", titulo: "Saldo por cobrar", descripcion: "Saldo pendiente de los turnos confirmados, en juego o finalizados del período. Incluye pagos de cualquier fecha.", unidad: "centimos" },
  { clave: "cargos-material", titulo: "Cargos por material", descripcion: "Cobros por material perdido o roto registrados en el período.", unidad: "centimos" },
  { clave: "redondeo-a-favor", titulo: "Redondeo a favor de clientes", descripcion: "Céntimos que no se cobraron o se entregaron de más en efectivo, porque no hay monedas de 1 ni de 5 céntimos.", unidad: "centimos" },
] as const;
export type Indicador = (typeof INDICADORES)[number]["clave"];
type Unidad = (typeof INDICADORES)[number]["unidad"];

const cifra = new Intl.NumberFormat("es-PE", { maximumFractionDigits: 2 });
const fechaCorta = new Intl.DateTimeFormat("es-PE", {
  weekday: "long", day: "numeric", month: "short", timeZone: "UTC",
});

export function fechaDelDashboard(desde: string, hasta: string) {
  if (desde !== hasta) {
    const dia = (fecha: string) => fecha.split("-").reverse().join("/");
    return `${dia(desde)} al ${dia(hasta)} · Lima`;
  }
  const partes = fechaCorta.formatToParts(new Date(`${desde}T00:00:00Z`));
  const parte = (tipo: Intl.DateTimeFormatPartTypes) => partes.find(({ type }) => type === tipo)?.value ?? "";
  const semana = parte("weekday");
  return `${semana.charAt(0).toUpperCase()}${semana.slice(1)} ${parte("day")} ${parte("month").replace(/\.$/, "")} · Lima`;
}

export function porcentajeCobrado(cobrado: number, proyectado: number) {
  return proyectado > 0 ? Math.round(100 * cobrado / proyectado) : 0;
}

export function formatearAporte(valor: number, unidad: Unidad): string {
  if (unidad === "centimos") return enSoles((valor / 100).toFixed(2));
  if (unidad === "minutos") return `${cifra.format(valor / 60)} h`;
  return cifra.format(valor);
}

export function rutaDelDashboard(periodo: Periodo, indicador?: Indicador, mes?: string) {
  const consulta = new URLSearchParams({ periodo });
  if (periodo === "mes" && mes) consulta.set("mes", mes);
  if (indicador) consulta.set("indicador", indicador);
  return `/administracion?${consulta}#${indicador ? "detalle-del-indicador" : "dashboard"}`;
}
