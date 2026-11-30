import { consultarPaginaPrivada } from "@/compartido/sesion/consultar-pagina-privada";
import { ahoraDeLaPeticion } from "@/compartido/sesion/ahora-de-la-peticion";
import type { EstadoDeReserva } from "@/compartido/reservas/estado-de-reserva";
import { INDICADORES, PERIODOS, type Indicador, type Periodo } from "../utilidades/indicadores";

export interface ReservaDelIndicador {
  codigo: string;
  inicio: string;
  fin: string;
  cancha: string;
  estado: EstadoDeReserva;
  aporte: number;
}

export interface Dashboard {
  periodo: Periodo;
  hoy: string;
  desde: string;
  hasta: string;
  totales: Record<Indicador, number>;
  detalle: { indicador: Indicador; reservas: ReservaDelIndicador[] } | null;
}

const DIA_EN_LIMA = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima" });
const MES_VALIDO = /^[1-9]\d{3}-(?:0[1-9]|1[0-2])$/;

function mesDeLaFecha(fecha: string | string[] | undefined, hoy: string): string | undefined {
  if (typeof fecha !== "string" || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(fecha) || fecha > hoy) return;
  const instante = new Date(`${fecha}T00:00:00Z`);
  if (!Number.isNaN(instante.getTime()) && instante.toISOString().slice(0, 10) === fecha) return fecha.slice(0, 7);
}

export async function consultarDashboard(parametros: Record<string, string | string[] | undefined>): Promise<Dashboard> {
  const consulta = new URLSearchParams();
  const periodo = PERIODOS.find(({ valor }) => valor === parametros.periodo);
  const indicador = INDICADORES.find(({ clave }) => clave === parametros.indicador);
  if (periodo) consulta.set("periodo", periodo.valor);
  if (periodo?.valor === "mes" && (parametros.fecha || parametros.mes)) {
    const hoy = DIA_EN_LIMA.format(await ahoraDeLaPeticion());
    const mes = parametros.fecha ? mesDeLaFecha(parametros.fecha, hoy) : parametros.mes;
    if (typeof mes === "string" && MES_VALIDO.test(mes) && mes <= hoy.slice(0, 7)) consulta.set("mes", mes);
  }
  if (indicador) consulta.set("indicador", indicador.clave);
  return consultarPaginaPrivada(
    `administracion/reportes/dashboard?${consulta}`,
    "No pudimos cargar el dashboard.",
  );
}
