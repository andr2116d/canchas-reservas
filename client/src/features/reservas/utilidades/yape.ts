/** El celular y el código de aprobación de Yape, que van directo a Culqi. */
export interface DatosDeYape {
  celular: string;
  codigo: string;
}

export function erroresDeYape({ celular, codigo }: DatosDeYape): Partial<Record<keyof DatosDeYape, string>> {
  const errores: Partial<Record<keyof DatosDeYape, string>> = {};
  if (!/^9\d{8}$/.test(celular)) errores.celular = "Ingresa el celular de tu Yape: 9 dígitos que empiezan con 9.";
  if (!/^\d{6}$/.test(codigo)) errores.codigo = "Ingresa los 6 dígitos del código de aprobación.";
  return errores;
}
