import type { Entorno } from '../../../../compartido/infraestructura/configuracion/configuracion';
import type { PasarelaDePagos } from '../../aplicacion/pasarela-de-pagos.port';
import { ClienteDeCulqi } from './culqi/cliente-de-culqi';
import { leerConfiguracionDeCulqi } from './culqi/configuracion-de-culqi';
import { CulqiPasarelaDePagosAdapter } from './culqi/culqi-pasarela-de-pagos.adapter';
import { DemostracionPasarelaDePagosAdapter } from './demostracion-pasarela-de-pagos.adapter';
import { leerModoDeLaPasarela } from './modo-de-la-pasarela';

function leerFormulario(valor: string | undefined): 'PROPIO' | 'CHECKOUT_CUSTOM' {
  switch (valor?.trim() || 'propio') {
    case 'propio':
      return 'PROPIO';
    case 'checkout-custom':
      return 'CHECKOUT_CUSTOM';
    default:
      throw new Error('CULQI_FORMULARIO admite «propio» o «checkout-custom».');
  }
}

/** La pasarela que indica el entorno; con Culqi valida sus llaves al arrancar. */
export function crearPasarelaDePagos(entorno: Entorno): PasarelaDePagos {
  if (leerModoDeLaPasarela(entorno) === 'DEMOSTRACION')
    return new DemostracionPasarelaDePagosAdapter();
  const configuracion = leerConfiguracionDeCulqi(entorno);
  return new CulqiPasarelaDePagosAdapter(new ClienteDeCulqi(configuracion), {
    llavePublica: configuracion.llavePublica,
    rsa: configuracion.rsaFrontend ?? null,
    formulario: leerFormulario(entorno.CULQI_FORMULARIO),
  });
}
