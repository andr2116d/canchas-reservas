const LIMITES = [
  'LIMITE_HOJAS_POR_HORA',
  'LIMITE_HOJAS_POR_DIA',
  'LIMITE_DESAFIOS_POR_MINUTO',
] as const;

/**
 * Sube los límites de hojas por IP para las pruebas que registran muchas, como las de numeración
 * o las del pico. Devuelve cómo dejarlos como estaban.
 */
export function sinLimitesDeHojasPorIp(): () => void {
  const antes = LIMITES.map((nombre) => [nombre, process.env[nombre]] as const);
  for (const nombre of LIMITES) process.env[nombre] = '1000';
  return () => {
    for (const [nombre, valor] of antes) {
      if (valor === undefined) delete process.env[nombre];
      else process.env[nombre] = valor;
    }
  };
}
