import type { Metadata } from "next";
import { Suspense } from "react";
import { consultarHorario } from "@/compartido/horario/horario.servidor";
import { CargaDelPanel } from "@/compartido/marco/carga-del-panel";
import { TARJETA } from "@/compartido/ui/estilos";
import { PanelDelPersonal } from "@/features/acceso/componentes/panel-del-personal";
import { consultarAdelanto } from "@/features/adelanto/servicios/adelanto.servidor";
import { consultarRegla } from "@/features/cancelacion/servicios/cancelacion.servidor";
import { consultarCanchas } from "@/features/canchas/servicios/canchas.servidor";
import { consultarDatosDelLocal } from "@/features/datos-del-local/servicios/datos-del-local.servidor";
import { AvisoDeDatosDelLocal } from "@/features/resumen/componentes/aviso-de-datos-del-local";
import { LoQueFaltaParaReservar } from "@/features/resumen/componentes/lo-que-falta-para-reservar";
import { loQueFaltaParaReservar } from "@/features/resumen/utilidades/lo-que-falta-para-reservar";
import { consultarTarifas } from "@/features/tarifas/servicios/tarifas.servidor";
import { DashboardDelLocal, EncabezadoDelDashboard } from "@/features/reportes/componentes/dashboard-del-local";
import { consultarDashboard } from "@/features/reportes/servicios/dashboard.servidor";

export const metadata: Metadata = { title: "Administración · La Previa" };

/** Revisa lo que una reserva necesita del local y si faltan sus datos, y dice qué falta. */
async function EstadoParaReservar() {
  const [horario, { tarifas }, adelanto, regla, canchas, local] = await Promise.all([
    consultarHorario(),
    consultarTarifas(),
    consultarAdelanto(),
    consultarRegla(),
    consultarCanchas(),
    consultarDatosDelLocal(),
  ]);
  const faltantes = loQueFaltaParaReservar({
    hayHorario: Boolean(horario.vigente),
    hayAdelanto: Boolean(adelanto.vigente),
    hayRegla: Boolean(regla.vigente),
    tiposOperativos: canchas.filter((cancha) => cancha.estado === "OPERATIVA").map((cancha) => cancha.tipo),
    tiposConTarifa: tarifas.filter((tarifa) => tarifa.vigente).map((tarifa) => tarifa.tipo),
  });
  return (
    <>
      <LoQueFaltaParaReservar faltantes={faltantes} />
      <AvisoDeDatosDelLocal hayDatos={local.vigente !== null} />
    </>
  );
}

type Parametros = Promise<Record<string, string | string[] | undefined>>;

async function DashboardDeAdministracion({ parametros }: { parametros: Parametros }) {
  const dashboard = await consultarDashboard(await parametros);
  if ("error" in dashboard) {
    return (
      <section id="dashboard" className="space-y-4">
        <EncabezadoDelDashboard />
        <p role="alert" className={`${TARJETA} text-[#8F1D17]`}>{dashboard.error}</p>
      </section>
    );
  }
  return <DashboardDelLocal dashboard={dashboard} />;
}

export default function PaginaDeAdministracion({ searchParams }: { searchParams: Parametros }) {
  return (
    <Suspense fallback={<CargaDelPanel />}>
      <PanelDelPersonal rol="ADMINISTRADOR">
        <Suspense fallback={<p role="status" className={`${TARJETA} font-semibold text-tinta`}>Cargando indicadores…</p>}>
          <DashboardDeAdministracion parametros={searchParams} />
        </Suspense>
        <EstadoParaReservar />
      </PanelDelPersonal>
    </Suspense>
  );
}
