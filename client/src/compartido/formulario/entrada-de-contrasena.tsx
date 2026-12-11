"use client";

import { type ComponentPropsWithRef, useState } from "react";

/** Entrada de contraseña oculta por defecto, con un botón para revisar lo escrito. */
export function EntradaDeContrasena({ id, className = "", ...entrada }: ComponentPropsWithRef<"input">) {
  const [visible, setVisible] = useState(false);
  const accion = visible ? "Ocultar" : "Mostrar";

  return (
    <span className="relative block">
      <input
        {...entrada}
        id={id}
        type={visible ? "text" : "password"}
        className={`${className} min-h-11 pr-24`}
        spellCheck={false}
        autoCapitalize="none"
        autoCorrect="off"
      />
      <button
        type="button"
        aria-label={`${accion} contraseña`}
        aria-controls={id}
        onClick={() => setVisible((anterior) => !anterior)}
        className="absolute inset-y-0 right-0.5 my-auto h-11 w-20 rounded-md text-sm font-semibold text-botella hover:bg-botella/8 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-botella"
      >
        {accion}
      </button>
    </span>
  );
}
