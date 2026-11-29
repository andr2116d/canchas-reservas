import { TarjetaDeRegla } from "@/compartido/ui/tarjeta-de-regla";
import type { TarifaDelTipo } from "../servicios/tarifas";
import { TarjetaDeTarifa } from "./tarjeta-de-tarifa";

/** Tarifa de cada tipo de cancha, lado a lado mientras haya espacio. */
export function TarifasDelLocal({ tarifas }: { tarifas: TarifaDelTipo[] }) {
  return (
    <TarjetaDeRegla
      id="tarifas"
      titulo="Tarifas por tipo de cancha"
      descripcion="Precio final de un turno completo, con IGV incluido. Un cambio rige para las reservas nuevas; las reservas ya hechas mantienen su precio."
    >
      <div className="flex flex-wrap gap-4">
        {tarifas.map((tarifa) => (
          <TarjetaDeTarifa key={tarifa.tipo} tarifa={tarifa} />
        ))}
      </div>
    </TarjetaDeRegla>
  );
}
