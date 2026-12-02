/** Proxies de confianza delante de la web: 1 en local; en AWS, CloudFront y el balanceador (2). */
function proxiesDeConfianza(): number {
  const valor = Number(process.env.SALTOS_PROXY);
  return Number.isInteger(valor) && valor > 0 ? valor : 1;
}

/**
 * Cabeceras de una consulta del server de Next a la API: la cookie y la IP de quien visita la
 * página, para que la API cuente sus límites por persona. Cada proxy de confianza agrega una IP al
 * final de la cadena; la de quien visita es la que agregó el primero. Las anteriores las puede
 * escribir cualquiera.
 */
export function cabecerasParaLaApi(
  cookie: string,
  ipReenviada?: string,
  proxies = proxiesDeConfianza(),
): Record<string, string> {
  const cadena = ipReenviada?.split(",").map((ip) => ip.trim()).filter(Boolean) ?? [];
  const ip = cadena.at(-proxies) ?? cadena[0];
  return ip ? { cookie, "x-forwarded-for": ip } : { cookie };
}
