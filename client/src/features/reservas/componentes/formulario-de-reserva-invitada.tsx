"use client";

import { RUTA_SIN_CUENTA, type TurnoElegido } from "@/compartido/sesion/turno-elegido";
import { TARJETA } from "@/compartido/ui/estilos";
import { type PedidoBaseInvitado, useFormularioInvitado } from "../hooks/use-formulario-invitado";
import { OtrasCanchasLibres } from "./otras-canchas-libres";
import { PasoDatosInvitado, PasoVerificarCorreo } from "./pasos-de-reserva-invitada";

interface FormularioDeReservaInvitadaProps {
  pedido: PedidoBaseInvitado;
  recargar: () => Promise<unknown>;
  dominio?: string;
  turno?: TurnoElegido;
}

/**
 * Reserva sin crear cuenta en dos pasos: primero verifica el correo con un código
 * de 6 dígitos, luego pide datos mínimos y consentimiento para separar y pasar al pago.
 */
export function FormularioDeReservaInvitada({ pedido, recargar, dominio, turno }: FormularioDeReservaInvitadaProps) {
  const f = useFormularioInvitado(pedido, recargar, dominio);
  return (
    <section aria-label="Separar sin cuenta" className={`${TARJETA} flex flex-col gap-4`}>
      {f.verificado ? (
        <PasoDatosInvitado
          correo={f.correo} precio={pedido.precio} adelanto={pedido.adelanto} datos={f.datos}
          acepta={f.acepta} enviando={f.enviando} errorGeneral={f.errorGeneral} errores={f.errores}
          alCambiar={(cambios) => { f.setDatos((actual) => ({ ...actual, ...cambios })); f.limpiar(); }}
          alCambiarAcepta={f.setAcepta}
          alSeparar={(e) => void f.separar(e)}
        />
      ) : (
        <PasoVerificarCorreo
          correo={f.correo} solicitudId={f.solicitudId} codigo={f.codigo} enviando={f.enviando}
          errorGeneral={f.errorGeneral} errores={f.errores}
          alCambiarCorreo={(valor) => { f.setCorreo(valor); f.limpiar(); }}
          alCambiarCodigo={(valor) => { f.setCodigo(valor); f.limpiar(); }}
          alPedirCodigo={(e) => void f.pedirCodigo(e)}
          alVerificarCodigo={(e) => void f.verificarCodigo(e)}
          alReiniciarCorreo={() => { f.setSolicitudId(null); f.setCodigo(""); f.limpiar(); }}
        />
      )}
      {turno && <OtrasCanchasLibres turno={turno} canchas={f.otrasCanchas} ruta={RUTA_SIN_CUENTA} />}
    </section>
  );
}
