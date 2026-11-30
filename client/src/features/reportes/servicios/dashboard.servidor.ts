import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { RUTA_DE_ACCESO } from "@/compartido/sesion/destino-de-sesion";
import { consultarApiPrivada } from "@/compartido/sesion/sesion.servidor";
import type { EstadoDeReserva } from "@/compartido/reservas/estado-de-reserva";
import type { Indicador, Periodo } from "../utilidades/indicadores";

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

export async function consultarDashboard(parametros: Record<string, string | string[] | undefined>): Promise<Dashboard | { error: string }> {
  const consulta = new URLSearchParams();
  for (const clave of ["periodo", "mes", "indicador"]) {
    const valor = parametros[clave];
    for (const item of Array.isArray(valor) ? valor : valor === undefined ? [] : [valor]) {
      consulta.append(clave, item);
    }
  }
  const respuesta = await consultarApiPrivada(
    `administracion/reportes/dashboard?${consulta}`,
    (await cookies()).toString(),
  );
  if (respuesta.status === 401) redirect(RUTA_DE_ACCESO);
  if (respuesta.status === 403) redirect("/acceso-no-autorizado");
  if (respuesta.status === 400) {
    const { mensaje, errores } = await respuesta.json() as { mensaje: string; errores?: Record<string, string> };
    return { error: Object.values(errores ?? {}).join(" ") || mensaje };
  }
  if (!respuesta.ok) throw new Error("No pudimos cargar el dashboard.");
  return (await respuesta.json()) as Dashboard;
}
