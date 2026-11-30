import { FormularioDeRestablecimiento } from "./formulario-de-restablecimiento";
import { MarcoDeRecuperacion } from "./marco-de-recuperacion";

/** Pantalla a la que lleva el enlace del correo: elegir la contraseña nueva. */
export function PantallaDeRestablecimiento() {
  return (
    <MarcoDeRecuperacion titulo="Elige tu nueva contraseña">
      <FormularioDeRestablecimiento />
    </MarcoDeRecuperacion>
  );
}
