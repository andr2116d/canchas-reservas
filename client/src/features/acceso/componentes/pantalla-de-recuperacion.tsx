import { FormularioDeRecuperacion } from "./formulario-de-recuperacion";
import { MarcoDeRecuperacion } from "./marco-de-recuperacion";

/** Pantalla «Olvidé mi contraseña»: pide el correo para enviar el enlace. */
export function PantallaDeRecuperacion() {
  return (
    <MarcoDeRecuperacion titulo="Recupera tu contraseña">
      <FormularioDeRecuperacion />
    </MarcoDeRecuperacion>
  );
}
