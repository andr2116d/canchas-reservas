import type { Metadata } from "next";
import { Suspense } from "react";
import { ProveedorDelBorrador } from "@/compartido/horario/borrador";
import { consultarHorario } from "@/compartido/horario/horario.servidor";
import { PanelDePestana, PestanasDeHorarioYTarifas, ProveedorDePestanas } from "@/compartido/horario/pestanas";
import { AjusteDelAdelanto } from "@/features/adelanto/componentes/ajuste-del-adelanto";
import { consultarAdelanto } from "@/features/adelanto/servicios/adelanto.servidor";
import { AjusteDelPlazo } from "@/features/plazo-de-pago/componentes/ajuste-del-plazo";
import { consultarPlazo } from "@/features/plazo-de-pago/servicios/plazo-de-pago.servidor";
import { EncabezadoDeSeccion } from "@/compartido/marco/encabezado-de-seccion";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { ColumnasDeAjustes, TarjetaDeRegla } from "@/compartido/ui/tarjeta-de-regla";
import { FormularioDeRegla } from "@/features/cancelacion/componentes/formulario-de-regla";
import { ProveedorDeLaRegla } from "@/features/cancelacion/componentes/proveedor-de-la-regla";
import { SimuladorDeCancelacion } from "@/features/cancelacion/componentes/simulador-de-cancelacion";
import { consultarRegla } from "@/features/cancelacion/servicios/cancelacion.servidor";
import { FormularioDeHorario } from "@/features/horario/componentes/formulario-de-horario";
import { TarifasDelLocal } from "@/features/tarifas/componentes/tarifas-del-local";
import { TurnosDelDia } from "@/features/tarifas/componentes/turnos-del-dia";
import { consultarTarifas } from "@/features/tarifas/servicios/tarifas.servidor";
import { AjusteDelTope } from "@/features/tope-de-turnos/componentes/ajuste-del-tope";
import { consultarTope } from "@/features/tope-de-turnos/servicios/tope-de-turnos.servidor";
import { AjusteDeLaVentana } from "@/features/ventana-de-llegada/componentes/ajuste-de-la-ventana";
import { consultarVentanaDeLlegada } from "@/features/ventana-de-llegada/servicios/ventana-de-llegada.servidor";

export const metadata: Metadata = { title: "Reglas de reserva · La Previa" };

/** Horario, tarifas y cancelación en pestañas; al costado, la vista previa de la pestaña elegida. */
async function ReglasDeReserva() {
  const [horario, { tarifas }, regla, adelanto, ventana, plazo, tope] = await Promise.all([
    consultarHorario(),
    consultarTarifas(),
    consultarRegla(),
    consultarAdelanto(),
    consultarVentanaDeLlegada(),
    consultarPlazo(),
    consultarTope(),
  ]);
  // Cuánto dura un turno en cada tipo con tarifa, para decir el tope en horas.
  const tipos = tarifas.flatMap(({ tipo, vigente }) => (vigente ? [{ tipo, horas: vigente.duracionDelTurnoHoras }] : []));
  return (
    <ProveedorDelBorrador>
      <ProveedorDeLaRegla>
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
          <div className="min-w-0">
            <PanelDePestana pestana="horario">
              <div className="flex flex-col gap-6">
                <FormularioDeHorario consultado={horario} />
                <AjusteDeLaVentana consultada={ventana} />
                <AjusteDelTope consultado={tope} tipos={tipos} />
              </div>
            </PanelDePestana>
            <PanelDePestana pestana="tarifas">
              <div className="flex flex-col gap-6">
                <TarifasDelLocal tarifas={tarifas} />
                <TarjetaDeRegla id="pago" titulo="Pago para separar un turno" descripcion="Cuánto se paga como mínimo para separar un turno y en cuánto tiempo. El resto se paga en el local.">
                  <ColumnasDeAjustes>
                    <AjusteDelAdelanto consultado={adelanto} />
                    <AjusteDelPlazo consultado={plazo} />
                  </ColumnasDeAjustes>
                </TarjetaDeRegla>
              </div>
            </PanelDePestana>
            <PanelDePestana pestana="cancelacion"><FormularioDeRegla consultada={regla} /></PanelDePestana>
          </div>
          <div className="lg:sticky lg:top-24">
            <PanelDePestana pestana="turnos"><TurnosDelDia /></PanelDePestana>
            <PanelDePestana pestana="simulador"><SimuladorDeCancelacion /></PanelDePestana>
          </div>
        </div>
      </ProveedorDeLaRegla>
    </ProveedorDelBorrador>
  );
}

export default function PaginaDeReglasDeReserva() {
  return (
    <ProveedorDePestanas>
      <EncabezadoDeSeccion
        titulo="Reglas de reserva"
        descripcion="Cuándo se juega, cuánto cuesta y qué pasa si alguien cancela. Cada cambio rige para las reservas nuevas."
        accion={<PestanasDeHorarioYTarifas />}
      />
      <Suspense fallback={<CargaDeContenido texto="Cargando reglas de reserva…" />}>
        <ReglasDeReserva />
      </Suspense>
    </ProveedorDePestanas>
  );
}
