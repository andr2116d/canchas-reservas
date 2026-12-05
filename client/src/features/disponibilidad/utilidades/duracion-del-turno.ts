interface Rango {
  desde: string;
  hasta: string;
  corto: boolean;
}

const enMinutos = (hora: string) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5));
const minutosDe = ({ desde, hasta }: Rango) => enMinutos(hasta) - enMinutos(desde);

/** «2 h», «1 h 30 min» o «30 min». */
function duracionEnPalabras(minutos: number): string {
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  return [horas > 0 && `${horas} h`, resto > 0 && `${resto} min`].filter(Boolean).join(" ");
}

/** Un turno completo de una hora no necesita decir hasta cuándo va; uno más largo, o el corto del final, sí. */
export const duraUnaHora = (turno: Rango) => !turno.corto && minutosDe(turno) === 60;

/** «de 17:00 a 19:00». */
export const rangoDelTurno = ({ desde, hasta }: Rango) => `de ${desde} a ${hasta}`;

/** La parte de día y la de noche de un turno que cruza la hora de la noche; nada si no la cruza. */
function partesDelTurno(turno: Rango, inicioDeLaNoche: string): string | undefined {
  const noche = enMinutos(inicioDeLaNoche);
  const dia = Math.max(0, Math.min(enMinutos(turno.hasta), noche) - enMinutos(turno.desde));
  const deNoche = Math.max(0, enMinutos(turno.hasta) - Math.max(enMinutos(turno.desde), noche));
  return dia > 0 && deNoche > 0 ? `${duracionEnPalabras(dia)} de día y ${duracionEnPalabras(deNoche)} de noche` : undefined;
}

/**
 * Por qué un turno no cuesta la tarifa de una sola franja: porque cruza a la noche o porque es el
 * turno corto del final. El monto lo calcula el server; esto solo lo explica.
 */
export function notaDelCobro(turno: Rango, inicioDeLaNoche: string): string | undefined {
  const partes = partesDelTurno(turno, inicioDeLaNoche);
  if (turno.corto) return `Turno corto de ${duracionEnPalabras(minutosDe(turno))}, cobrado en proporción${partes ? `: ${partes}` : ""}.`;
  return partes && `Cobrado en proporción: ${partes}.`;
}
