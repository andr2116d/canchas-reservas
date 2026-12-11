import { reglasDeLaFactura } from '../../../compartido/dominio/comprobante-de-cobro';
import { Ruc } from '../../../compartido/dominio/ruc.value-object';
import { validarCampos } from '../../../compartido/dominio/validar-campos';
import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';
import type { ConsultaDeRuc, RucConsultado } from './consulta-de-ruc.port';

/** Resultado de consultar un RUC para emitir una factura electrónica. */
export type ResultadoDeConsultaDeRuc =
  | {
      tipo: 'encontrado';
      razonSocial: string;
      direccion: string | null;
      condicion: string | null;
    }
  | { tipo: 'inactivo'; estado: string }
  | { tipo: 'no-encontrado' }
  | { tipo: 'no-disponible' };

const NO_PERMITIDO_RAZON = /[^\p{L}\p{M}0-9 .,&\-()/]/gu;
const NO_PERMITIDO_DIRECCION = /[^\p{L}\p{M}0-9 .,#°º\-/]/gu;
const MAXIMO_TEXTO = 150;

/**
 * Consulta un RUC válido en el registro tributario y devuelve su razón social, dirección
 * fiscal y condición si figura ACTIVO. Si está de baja o suspendido, informa el estado.
 */
export class ConsultarRucUseCase {
  constructor(private readonly registro: ConsultaDeRuc) {}

  async ejecutar(ruc: string): Promise<ResultadoDeConsultaDeRuc> {
    const { ruc: validado } = validarCampos({
      ruc: () => Ruc.crear(ruc),
    });
    return interpretarResultado(
      validado.numero,
      await this.registro.consultar(validado.numero),
    );
  }
}

function interpretarResultado(
  ruc: string,
  consultado: RucConsultado,
): ResultadoDeConsultaDeRuc {
  if (consultado.tipo !== 'encontrado') return consultado;
  const estado = normalizarTexto(consultado.estado).toUpperCase();
  if (estado !== 'ACTIVO') {
    return { tipo: 'inactivo', estado: estado || 'INACTIVO' };
  }
  const razonSocial = limpiarRazonSocial(ruc, consultado.razonSocial);
  if (!razonSocial) return { tipo: 'no-disponible' };
  return {
    tipo: 'encontrado',
    razonSocial,
    direccion: limpiarDireccion(ruc, consultado.direccion),
    condicion: normalizarTexto(consultado.condicion ?? '').toUpperCase() || null,
  };
}

function normalizarTexto(texto: string): string {
  return texto.trim().replace(/\s+/g, ' ');
}

function limpiarRazonSocial(ruc: string, texto: string): string | null {
  const saneado = normalizarTexto(texto.replace(NO_PERMITIDO_RAZON, ' ')).slice(
    0,
    MAXIMO_TEXTO,
  );
  try {
    return reglasDeLaFactura({ ruc, razonSocial: saneado }).facturaRazonSocial();
  } catch (error) {
    if (error instanceof ValorInvalidoError) return null;
    throw error;
  }
}

function limpiarDireccion(ruc: string, texto: string | null): string | null {
  if (!texto) return null;
  const saneado = normalizarTexto(
    texto.replace(NO_PERMITIDO_DIRECCION, ' '),
  ).slice(0, MAXIMO_TEXTO);
  if (!saneado || /^-+$/.test(saneado)) return null;
  try {
    return reglasDeLaFactura({
      ruc,
      razonSocial: 'Valido',
      direccion: saneado,
    }).facturaDireccion();
  } catch (error) {
    if (error instanceof ValorInvalidoError) return null;
    throw error;
  }
}
