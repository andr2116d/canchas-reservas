import { DatosPublicosDelLocalUseCase } from '../../../src/modulos/datos-del-local/api-datos-del-local';
import { DefinirDatosDelLocalUseCase } from '../../../src/modulos/datos-del-local/aplicacion/definir-datos-del-local.use-case';
import { VentanaDeLlegadaUseCase } from '../../../src/modulos/adelanto/api-adelanto';
import { PlazoVigenteUseCase } from '../../../src/modulos/plazo-de-pago/api-plazo-de-pago';
import { TopeVigenteUseCase } from '../../../src/modulos/tope-de-turnos/api-tope-de-turnos';
import { ConsultarElClubUseCase } from '../../../src/modulos/club/aplicacion/consultar-el-club.use-case';
import { EnMemoriaAdelantoRepository } from '../../adelanto/dobles/en-memoria-adelanto.repository';
import { EnMemoriaVentanasDeLlegada } from '../../adelanto/dobles/en-memoria-ventanas-de-llegada';
import { EnMemoriaReglaDeCancelacionRepository } from '../../cancelacion/dobles/en-memoria-regla-de-cancelacion.repository';
import { RelojDePrueba } from '../../compartido/dobles/reloj-de-prueba';
import { EnMemoriaDatosDelLocalRepository } from '../../datos-del-local/dobles/en-memoria-datos-del-local.repository';
import { EnMemoriaHorarioRepository } from '../../horario/dobles/en-memoria-horario.repository';
import { EnMemoriaPlazoDePagoRepository } from '../../plazo-de-pago/dobles/en-memoria-plazo-de-pago.repository';
import { EnMemoriaTarifaRepository } from '../../tarifas/dobles/en-memoria-tarifa.repository';
import { EnMemoriaTopeDeTurnosRepository } from '../../tope-de-turnos/dobles/en-memoria-tope-de-turnos.repository';
import { CatalogoDePrueba } from '../dobles/catalogo-de-prueba';

/** La consulta del club con todo en memoria, y cada repositorio para cargarle lo que la prueba necesita. */
export function prepararElClub(opciones?: { pagoConQr?: boolean }) {
  const tarifas = new EnMemoriaTarifaRepository();
  const horarios = new EnMemoriaHorarioRepository();
  const adelantos = new EnMemoriaAdelantoRepository();
  const reglas = new EnMemoriaReglaDeCancelacionRepository();
  const catalogo = new CatalogoDePrueba();
  const datosDelLocal = new EnMemoriaDatosDelLocalRepository();
  const plazos = new EnMemoriaPlazoDePagoRepository();
  const ventanas = new EnMemoriaVentanasDeLlegada();
  const topes = new EnMemoriaTopeDeTurnosRepository();
  const consultar = new ConsultarElClubUseCase({
    tarifas,
    horarios,
    adelantos,
    reglas,
    catalogo,
    local: new DatosPublicosDelLocalUseCase(datosDelLocal),
    plazo: new PlazoVigenteUseCase(plazos),
    llegada: new VentanaDeLlegadaUseCase(ventanas, new RelojDePrueba()),
    tope: new TopeVigenteUseCase(topes),
    pagoConQr: opciones?.pagoConQr,
  });
  const definirLocal = new DefinirDatosDelLocalUseCase(
    datosDelLocal,
    new RelojDePrueba(),
  );
  return {
    consultar,
    tarifas,
    horarios,
    adelantos,
    reglas,
    catalogo,
    definirLocal,
    plazos,
    ventanas,
    topes,
  };
}
