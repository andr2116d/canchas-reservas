import type { ClienteDeCulqi } from './cliente-de-culqi';

/** Lo que se lee de un cargo de Culqi. */
export interface CargoDeCulqi {
  id: string;
  amount: number;
  amount_refunded?: number;
  current_amount?: number;
  outcome?: { type?: string };
  metadata?: Record<string, unknown>;
}

/** Una devolución de Culqi. */
export interface DevolucionDeCulqi {
  id: string;
  charge_id: string;
  amount: number;
}

export const CODIGO_DE_CARGO = /^chr_(test|live)_[A-Za-z0-9]+$/;
const CURSOR = /^[a-z]{3}_(test|live)_[A-Za-z0-9]+$/;
// Hasta 2000 elementos: más que los cargos de un rato de consulta en un local.
const MAXIMO_DE_PAGINAS = 20;

const esObjeto = (valor: unknown): valor is Record<string, unknown> =>
  !!valor && typeof valor === 'object' && !Array.isArray(valor);

/** Un cargo aprobado, con su código válido. */
export function esCargoAprobado(valor: unknown): valor is CargoDeCulqi {
  if (!esObjeto(valor)) return false;
  const { id, amount, outcome } = valor;
  return (
    typeof id === 'string' &&
    CODIGO_DE_CARGO.test(id) &&
    typeof amount === 'number' &&
    esObjeto(outcome) &&
    outcome.type === 'venta_exitosa'
  );
}

/** El cargo es de ese intento, de esa reserva y por ese monto. */
export function esDelIntento(
  cargo: CargoDeCulqi,
  intento: { intentoId: number; codigoDeReserva: string; centimos: number },
): boolean {
  const metadata = cargo.metadata ?? {};
  return (
    metadata.intento_id === String(intento.intentoId) &&
    metadata.reserva === intento.codigoDeReserva &&
    cargo.amount === intento.centimos
  );
}

/** Lee todas las páginas de una lista de Culqi (`/charges`, `/refunds`) con su filtro. */
export async function leerLista(
  cliente: ClienteDeCulqi,
  ruta: string,
): Promise<unknown[]> {
  const elementos: unknown[] = [];
  let siguiente: string | undefined;
  for (let pagina = 0; pagina < MAXIMO_DE_PAGINAS; pagina++) {
    const conCursor = siguiente ? `${ruta}&after=${siguiente}` : ruta;
    const { estado, cuerpo } = await cliente.leer(conCursor);
    if (estado !== 200 || !Array.isArray(cuerpo.data))
      throw new Error('Culqi no dio la lista.');
    elementos.push(...cuerpo.data);
    siguiente = cursorSiguiente(cuerpo.paging);
    if (!siguiente) return elementos;
  }
  throw new Error('La lista de Culqi tiene más páginas de las que se leen.');
}

function cursorSiguiente(paginado: unknown): string | undefined {
  if (!esObjeto(paginado) || !paginado.next || !esObjeto(paginado.cursors))
    return undefined;
  const { after } = paginado.cursors;
  return typeof after === 'string' && CURSOR.test(after) ? after : undefined;
}

export function esDevolucion(valor: unknown): valor is DevolucionDeCulqi {
  return (
    esObjeto(valor) &&
    typeof valor.id === 'string' &&
    /^ref_(test|live)_[A-Za-z0-9]+$/.test(valor.id) &&
    typeof valor.charge_id === 'string' &&
    typeof valor.amount === 'number'
  );
}
