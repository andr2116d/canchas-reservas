"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useSyncExternalStore } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { atenderRechazo } from "@/compartido/formulario/marcar-errores-del-server";
import { campoCon, reglaDeContrasena } from "@/compartido/formulario/reglas-de-datos-personales";
import { cambiarConEnlace } from "../servicios/recuperacion.api";

const esquema = z
  .object({ contrasena: campoCon(reglaDeContrasena), confirmacion: z.string() })
  .refine(({ contrasena, confirmacion }) => contrasena === confirmacion, {
    message: "Las contraseñas deben coincidir.",
    path: ["confirmacion"],
  });

type DatosDeContrasena = z.infer<typeof esquema>;

function escucharLaDireccion(alCambiar: () => void) {
  window.addEventListener("hashchange", alCambiar);
  return () => window.removeEventListener("hashchange", alCambiar);
}

/** El código del enlace va después de «#»: nunca llega al server en la dirección. Nada hasta que carga la página. */
function useCodigoDelEnlace(): string | undefined {
  return useSyncExternalStore(
    escucharLaDireccion,
    () => window.location.hash.slice(1),
    () => undefined,
  );
}

export type EstadoDelEnlace = "cargando" | "listo" | "invalido" | "cambiada";

/** Cambia la contraseña con el código del enlace; si el enlace ya no sirve, ofrece pedir otro. */
export function useRestablecerContrasena() {
  const codigo = useCodigoDelEnlace();
  const [terminado, setTerminado] = useState<"invalido" | "cambiada">();
  const [errorGeneral, setErrorGeneral] = useState<string>();
  const formulario = useForm<DatosDeContrasena>({
    resolver: zodResolver(esquema),
    defaultValues: { contrasena: "", confirmacion: "" },
  });

  const enviar = formulario.handleSubmit(async ({ contrasena }) => {
    setErrorGeneral(undefined);
    const resultado = await cambiarConEnlace(codigo ?? "", contrasena);
    if (resultado.tipo === "cambiada") setTerminado("cambiada");
    else if (resultado.tipo === "enlace-invalido") setTerminado("invalido");
    else setErrorGeneral(atenderRechazo(formulario, resultado));
  });

  let estado: EstadoDelEnlace = "listo";
  if (codigo === undefined) estado = "cargando";
  else if (terminado) estado = terminado;
  else if (codigo === "") estado = "invalido";
  return { estado, formulario, enviar, errorGeneral };
}
