import type { Correo } from '../../correo/dominio/correo';
import { MINUTOS_DE_VIGENCIA_DEL_ENLACE } from '../dominio/enlace-de-recuperacion';

const FIRMA = 'La Previa';

function enHtml(parrafos: string[]): string {
  return (
    '<div style="font-family:Arial,sans-serif;color:#13261e;line-height:1.5">' +
    parrafos.map((p) => `<p>${p}</p>`).join('') +
    '</div>'
  );
}

/**
 * Correo con el enlace para cambiar la contraseña. El código va después de «#» para que no
 * llegue a los registros de ningún servidor ni se envíe a otros sitios.
 */
export function correoDeEnlaceDeRecuperacion(
  para: string,
  urlPublica: string,
  codigo: string,
): Correo {
  const enlace = `${urlPublica}/restablecer-contrasena#${codigo}`;
  const intro = 'Pediste cambiar tu contraseña de La Previa.';
  const vigencia = `Usa este enlace en los próximos ${MINUTOS_DE_VIGENCIA_DEL_ENLACE} minutos; solo sirve una vez:`;
  const ignorar = 'Si no fuiste tú, ignora este correo: tu contraseña no cambia.';
  return {
    para,
    asunto: 'Cambia tu contraseña de La Previa',
    texto: [intro, vigencia, enlace, ignorar, FIRMA].join('\n\n'),
    html: enHtml([
      intro,
      vigencia,
      `<a href="${enlace}">Cambiar mi contraseña</a>`,
      ignorar,
      FIRMA,
    ]),
  };
}

/** Aviso de que la contraseña cambió, para que quien no fue lo note. */
export function correoDeContrasenaCambiada(para: string): Correo {
  const aviso = 'Tu contraseña de La Previa cambió. Si no fuiste tú, escríbenos.';
  return {
    para,
    asunto: 'Tu contraseña de La Previa cambió',
    texto: [aviso, FIRMA].join('\n\n'),
    html: enHtml([aviso, FIRMA]),
  };
}
