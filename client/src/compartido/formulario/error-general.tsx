/** Un error que no es de un campo, como la falta de conexión; se anuncia al aparecer. */
export function ErrorGeneral({ mensaje, compacto = false }: { mensaje?: string; compacto?: boolean }) {
  if (!mensaje) return null;
  const estilo = compacto ? "font-medium leading-5" : "rounded-lg bg-error-fondo px-4 py-3";
  return (
    <p role="alert" className={`text-sm text-error ${estilo}`}>
      {mensaje}
    </p>
  );
}
