"use client";

import { useWatch } from "react-hook-form";
import { horarioDeOficinaEnPalabras } from "@/compartido/club/utilidades/horario-de-oficina";
import { telefonoLegible } from "@/compartido/club/utilidades/telefonos";
import type { DatosDelFormularioDelLocal } from "../esquemas/datos-del-local.schema";
import { DISTRITOS_DE_TRUJILLO } from "../utilidades/distritos";

const POR_ESCRIBIR = "…";

/** Cómo se leerán los datos en el pie y en el contacto de la web, mientras se escriben. */
export function VistaPreviaDelLocal() {
  const datos = useWatch<DatosDelFormularioDelLocal>() as DatosDelFormularioDelLocal;
  const distrito = DISTRITOS_DE_TRUJILLO.find((d) => d.valor === datos.distrito)?.texto;
  const telefonos = [datos.celular, datos.fijo].filter((t) => t.trim() !== "");

  return (
    <section aria-labelledby="previa-del-local" className="flex flex-col gap-2 rounded-xl bg-tiza p-4 text-sm">
      <h3 id="previa-del-local" className="text-xs font-bold text-grava">Así se verá en la web</h3>
      <p className="font-semibold text-tinta">{`${datos.razonSocial || POR_ESCRIBIR} · RUC ${datos.ruc || POR_ESCRIBIR}`}</p>
      <p className="text-grava">{`${datos.direccion || POR_ESCRIBIR}, ${distrito ?? POR_ESCRIBIR}, Trujillo, La Libertad`}</p>
      <ul className="flex flex-col text-grava tabular-nums">
        {telefonos.map((telefono) => <li key={telefono}>{telefonoLegible(telefono)}</li>)}
        <li>{datos.correo || POR_ESCRIBIR}</li>
      </ul>
      {datos.horarioDeOficina.dias.length > 0 && (
        <p className="text-grava">{`Oficina: ${horarioDeOficinaEnPalabras(datos.horarioDeOficina)}`}</p>
      )}
    </section>
  );
}
