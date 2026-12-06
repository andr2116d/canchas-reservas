import { Sesion } from './sesion.entity';

const INICIO = new Date('2026-11-22T10:00:00.000Z');

function minutosDespues(minutos: number): Date {
  return new Date(INICIO.getTime() + minutos * 60 * 1000);
}

function unaSesionAbierta(): Sesion {
  return Sesion.abrir(1, Sesion.preparar('hash-del-token', INICIO));
}

describe('Sesion', () => {
  it('vence como máximo 8 horas después de abrirse', () => {
    const sesion = unaSesionAbierta();

    expect(sesion.expiraEn).toEqual(minutosDespues(8 * 60));
  });

  it('la de un jugador está vigente un milisegundo antes de cumplir 30 minutos sin actividad', () => {
    const sesion = unaSesionAbierta();

    expect(
      sesion.estaVigente(new Date(minutosDespues(30).getTime() - 1), 'JUGADOR'),
    ).toBe(true);
  });

  it('la de un jugador vence al cumplir 30 minutos sin actividad', () => {
    const sesion = unaSesionAbierta();

    expect(sesion.estaVigente(minutosDespues(30), 'JUGADOR')).toBe(false);
  });

  it.each(['RECEPCIONISTA', 'ADMINISTRADOR'] as const)(
    'la de %s aguanta 2 horas sin actividad',
    (rol) => {
      const sesion = unaSesionAbierta();

      expect(sesion.estaVigente(minutosDespues(119), rol)).toBe(true);
      expect(sesion.estaVigente(minutosDespues(120), rol)).toBe(false);
    },
  );

  it('dice cuándo vence según el rol', () => {
    const sesion = unaSesionAbierta();

    expect(sesion.venceEn('JUGADOR')).toEqual(minutosDespues(30));
    expect(sesion.venceEn('RECEPCIONISTA')).toEqual(minutosDespues(120));
  });

  it('la actividad renueva el plazo de inactividad', () => {
    const sesion = unaSesionAbierta().registrarActividad(minutosDespues(20));

    expect(sesion.estaVigente(minutosDespues(45), 'JUGADOR')).toBe(true);
  });

  it('vence a las 8 horas aunque haya actividad', () => {
    let sesion = unaSesionAbierta();
    for (let minuto = 10; minuto < 8 * 60; minuto += 10) {
      sesion = sesion.registrarActividad(minutosDespues(minuto));
    }

    expect(sesion.estaVigente(minutosDespues(8 * 60), 'ADMINISTRADOR')).toBe(
      false,
    );
  });
});
