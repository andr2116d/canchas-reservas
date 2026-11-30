"use client";

import { useEffect, useState } from "react";
import { enviarJson } from "../api/enviar-json";
import type { Aviso, NombresDelPersonal } from "./avisos";

interface FichaConNombre {
  ficha: { nombres: string; apellidos: string };
}

/** «Rosa Quispe»: el primer nombre y el primer apellido. */
function nombreCorto({ nombres, apellidos }: FichaConNombre["ficha"]): string {
  return `${nombres.split(" ")[0]} ${apellidos.split(" ")[0]}`;
}

/**
 * Los nombres de las recepcionistas que piden restablecer su contraseña. El aviso solo guarda su
 * cuenta, así que el nombre se pide aparte y solo lo ve administración, que es quien lo recibe.
 */
export function useNombresDelPersonal(avisos: Aviso[]): NombresDelPersonal {
  const [nombres, setNombres] = useState<NombresDelPersonal>({});
  const cuentas = [...new Set(avisos.filter((a) => a.tipo === "RESTABLECIMIENTO_SOLICITADO").map((a) => a.referencia))];
  const pendientes = cuentas.filter((cuenta) => !(cuenta in nombres)).join(",");

  useEffect(() => {
    for (const cuenta of pendientes ? pendientes.split(",") : []) {
      void enviarJson<FichaConNombre>(`/api/recepcionistas/${cuenta}`, "GET").then((respuesta) => {
        if (respuesta.tipo === "aceptado") setNombres((actuales) => ({ ...actuales, [cuenta]: nombreCorto(respuesta.cuerpo.ficha) }));
      });
    }
  }, [pendientes]);

  return nombres;
}
