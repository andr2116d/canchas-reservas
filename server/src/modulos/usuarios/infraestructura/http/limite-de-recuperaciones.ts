import { Inject, Injectable } from '@nestjs/common';
import {
  CIFRADOR,
  type Cifrador,
} from '../../../../compartido/aplicacion/cifrador.port';
import {
  RELOJ,
  type Reloj,
} from '../../../../compartido/aplicacion/reloj.port';
import { leerEntero } from '../../../../compartido/infraestructura/configuracion/configuracion';
import { PEDIDOS_POR_HORA } from '../../dominio/enlace-de-recuperacion';

const UNA_HORA = 60 * 60 * 1000;
// Por encima de este tamaño se descartan los registros vencidos, para acotar la memoria.
const REGISTROS_ANTES_DE_LIMPIAR = 10_000;

/** Pedidos por hora permitidos; 5 si no se configura. */
function leerLimiteDeRecuperaciones(): number {
  return leerEntero(
    process.env,
    'LIMITE_RECUPERACIONES_POR_HORA',
    PEDIDOS_POR_HORA,
  );
}

/** Pedidos por hora desde una misma IP. */
export const LIMITE_DE_RECUPERACIONES_POR_IP = {
  default: { limit: leerLimiteDeRecuperaciones, ttl: UNA_HORA },
};

interface Pedidos {
  cantidad: number;
  ventanaHasta: number;
}

/**
 * Límite de pedidos por correo, sin importar la IP: 5 por hora, exista o no la cuenta, para que
 * el límite tampoco revele qué correos están registrados. El correo se guarda como hash.
 */
@Injectable()
export class LimiteDeRecuperaciones {
  private readonly pedidos = new Map<string, Pedidos>();

  constructor(
    @Inject(CIFRADOR) private readonly cifrador: Cifrador,
    @Inject(RELOJ) private readonly reloj: Reloj,
  ) {}

  /** Cuenta un pedido y devuelve los segundos que faltan para poder pedir otra vez; 0 si se acepta. */
  registrar(correo: string): number {
    const clave = this.cifrador.hashParaBuscar(
      `recuperacion:${correo.trim().toLowerCase()}`,
    );
    const ahora = this.reloj.ahora().getTime();
    const anterior = this.pedidos.get(clave);
    const vigente =
      anterior && anterior.ventanaHasta > ahora ? anterior : undefined;
    const registro = vigente ?? {
      cantidad: 0,
      ventanaHasta: ahora + UNA_HORA,
    };
    if (registro.cantidad >= PEDIDOS_POR_HORA) {
      return Math.ceil((registro.ventanaHasta - ahora) / 1000);
    }
    registro.cantidad += 1;
    this.pedidos.set(clave, registro);
    this.descartarVencidos(ahora);
    return 0;
  }

  private descartarVencidos(ahora: number): void {
    if (this.pedidos.size <= REGISTROS_ANTES_DE_LIMPIAR) return;
    for (const [clave, registro] of this.pedidos) {
      if (registro.ventanaHasta <= ahora) this.pedidos.delete(clave);
    }
  }
}
