import type { RespuestaDeLaApi } from "@/compartido/api/enviar-json";
import { ErrorGeneral } from "@/compartido/formulario/error-general";
import { BOTON_SECUNDARIO, TARJETA } from "@/compartido/ui/estilos";
import { mensajeDeRecepcion } from "../servicios/recepcion.api";

interface AccionNoDisponibleProps {
  codigo: string;
  respuesta: Exclude<RespuestaDeLaApi<unknown>, { tipo: "aceptado" }>;
  alConsultar: () => void;
}

/**
 * Por qué una acción de recepción no se puede hacer ahora con la reserva. Si el estado de la
 * reserva lo impide (409) es un aviso, no un error; una falla de conexión o del server sí lo es.
 */
export function AccionNoDisponible({ codigo, respuesta, alConsultar }: AccionNoDisponibleProps) {
  const mensaje = mensajeDeRecepcion(respuesta);
  const esAviso = respuesta.tipo === "rechazado" && respuesta.estado === 409;
  return (
    <section aria-labelledby="accion-no-disponible" className={`${TARJETA} flex flex-col items-start gap-3`}>
      <h2 id="accion-no-disponible" className="font-titular text-2xl font-black text-cancha">Reserva {codigo}</h2>
      {esAviso
        ? <p role="status" className="rounded-lg border-l-4 border-botella bg-tiza px-4 py-3 text-tinta">{mensaje}</p>
        : <ErrorGeneral mensaje={mensaje} />}
      <button type="button" onClick={alConsultar} className={BOTON_SECUNDARIO}>Consultar de nuevo</button>
    </section>
  );
}
