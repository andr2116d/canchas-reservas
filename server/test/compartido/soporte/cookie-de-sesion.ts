export function cookieDeSesion(cabeceras: Record<string, unknown>): string {
  const cookies = (cabeceras['set-cookie'] as string[] | undefined) ?? [];
  const cookie = cookies.find((valor) => valor.startsWith('sesion='));
  if (!cookie) throw new Error('La respuesta no trae la cookie de sesión.');
  return cookie;
}

export function cookieDe(respuesta: { headers: Record<string, unknown> }): string {
  return cookieDeSesion(respuesta.headers).split(';')[0];
}

export function cookieConNombre(
  respuesta: { headers: Record<string, unknown> },
  nombre: string,
): string {
  const cookies = (respuesta.headers['set-cookie'] as string[] | undefined) ?? [];
  const cookie = cookies.find((valor) => valor.startsWith(`${nombre}=`));
  if (!cookie) throw new Error(`La respuesta no trae la cookie ${nombre}.`);
  return cookie.split(';')[0];
}
