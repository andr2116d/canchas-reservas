import { PLANTILLAS } from './plantillas-de-whatsapp';

interface MensajeDePlantilla {
  plantilla: string;
  parametros: string[];
  ruta: string;
}

/**
 * El mensaje de una plantilla como texto libre, para enviarlo sin pasar por Meta: el cuerpo con
 * sus datos y, al final, el texto del botón con el enlace a la página de la reserva.
 */
export function textoDelWhatsapp(
  { plantilla, parametros, ruta }: MensajeDePlantilla,
  urlPublica: string,
): string {
  const definida = Object.values(PLANTILLAS).find(
    ({ nombre }) => nombre === plantilla,
  );
  if (!definida) throw new Error(`No existe la plantilla ${plantilla}.`);
  const cuerpo = definida.cuerpo.replace(
    /\{\{(\d+)\}\}/g,
    (_, posicion: string) => {
      const valor = parametros[Number(posicion) - 1];
      if (valor === undefined)
        throw new Error(`Faltan datos para la plantilla ${plantilla}.`);
      return valor;
    },
  );
  return `${cuerpo}\n\n${definida.boton}: ${urlPublica}/${ruta}`;
}
