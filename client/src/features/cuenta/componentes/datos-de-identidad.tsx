import type { Cuenta } from "@/compartido/cuenta/cuenta.servidor";

import { NOMBRE_DEL_DOCUMENTO } from "@/compartido/formulario/documento-fijo";
import { diaEnLima } from "@/compartido/ui/fecha-en-lima";

function fechaLegible(fecha: string): string {
  const [anio, mes, dia] = fecha.split("-");
  return `${dia}/${mes}/${anio}`;
}

/** Si recepción ya comparó la cuenta del jugador con su documento físico, y cuándo. */
function EstadoDeLaValidacion({ validadaEn }: { validadaEn: string | null }) {
  if (validadaEn) return <p className="text-sm font-semibold text-botella">Validada en recepción el {fechaLegible(diaEnLima(validadaEn))}</p>;
  return (
    <p className="text-sm text-grava">
      <span className="font-semibold text-tinta">Por validar</span>
      <br />
      En tu primer check-in, recepción verá tu documento para validar tu cuenta.
    </p>
  );
}

/** Datos que identifican a la persona: se ven, pero no se cambian desde la cuenta. */
export function DatosDeIdentidad({ cuenta }: { cuenta: Cuenta }) {
  const quienCorrige = cuenta.rol === "JUGADOR" ? "pide a recepción que los corrija" : "pide a administración que los corrija";
  const filas = [
    ["Nombre", `${cuenta.nombres} ${cuenta.apellidos}`],
    ["Documento", cuenta.tipoDocumento && `${NOMBRE_DEL_DOCUMENTO[cuenta.tipoDocumento]} ${cuenta.numeroDocumento}`],
    ["Fecha de nacimiento", cuenta.fechaNacimiento && fechaLegible(cuenta.fechaNacimiento)],
  ].filter((fila): fila is [string, string] => Boolean(fila[1]));

  return (
    <div className="flex flex-col gap-3">
      <dl className="grid gap-x-6 gap-y-2 rounded-xl bg-tiza p-4 sm:grid-cols-[auto_1fr]">
        {filas.map(([dato, valor]) => (
          <div key={dato} className="contents">
            <dt className="text-sm font-semibold text-grava">{dato}</dt>
            <dd className="font-bold text-tinta">{valor}</dd>
          </div>
        ))}
      </dl>
      {cuenta.rol === "JUGADOR" && <EstadoDeLaValidacion validadaEn={cuenta.identidadValidadaEn} />}
      <p className="text-sm text-grava">Estos datos te identifican. Si alguno está mal, {quienCorrige}.</p>
    </div>
  );
}
