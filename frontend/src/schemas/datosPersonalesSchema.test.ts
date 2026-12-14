import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { z } from 'zod';
import { celular, correo, dni, fechaDeNacimiento, nombreCompleto } from '@/schemas/datosPersonalesSchema';
import { registerSchema } from '@/schemas/registerSchema';
import { altaMostradorSchema } from '@/schemas/altaMostradorSchema';
import { registrarMedicoSchema } from '@/schemas/registrarMedicoSchema';
import { registrarUsuarioSchema } from '@/schemas/registrarUsuarioSchema';
import { completarFechaDeNacimientoSchema, perfilPacienteSchema } from '@/schemas/perfilPacienteSchema';
import { perfilMedicoSchema } from '@/schemas/perfilMedicoSchema';

// El primer aviso de un valor, el que muestra el formulario, o undefined si el valor es válido.
const avisoDe = (regla: z.ZodType, valor: unknown) => regla.safeParse(valor).error?.issues[0]?.message;

// El primer aviso de un campo al validar un formulario entero.
const avisoDelCampo = (esquema: z.ZodType, datos: object, campo: string) =>
    esquema.safeParse(datos).error?.issues.find((issue) => issue.path[0] === campo)?.message;

describe('datosPersonalesSchema', () => {
    it.each(['Luis Paredes', 'María Núñez', 'Luis Agüero', 'ÁNGEL ARGÜELLES'])('acepta el nombre «%s»', (nombre) => {
        expect(avisoDe(nombreCompleto, nombre)).toBeUndefined();
    });

    it.each([
        ['Lu', 'Mínimo 3 caracteres'],
        ['a'.repeat(101), 'Máximo 100 caracteres'],
        ['Dr. Luis Paredes', 'Solo se permiten letras y espacios'],
        ['Luis 2', 'Solo se permiten letras y espacios'],
    ])('rechaza el nombre «%s»: %s', (nombre, aviso) => {
        expect(avisoDe(nombreCompleto, nombre)).toBe(aviso);
    });

    it('el DNI tiene 8 dígitos, el celular 9 y empieza con 9, y el correo tiene hasta 100 caracteres', () => {
        expect(avisoDe(dni, '41234567')).toBeUndefined();
        expect(avisoDe(dni, '4123456')).toBe('El DNI debe tener exactamente 8 dígitos');
        expect(avisoDe(celular, '987654321')).toBeUndefined();
        expect(avisoDe(celular, '887654321')).toBe('Debe empezar con 9 y tener 9 dígitos');
        expect(avisoDe(correo, 'luis@ejemplo.com')).toBeUndefined();
        expect(avisoDe(correo, 'luis')).toBe('Correo inválido');
        expect(avisoDe(correo, `${'a'.repeat(90)}@ejemplo.com`)).toBe('Máximo 100 caracteres');
    });
});

// La fecha de nacimiento (ADR 0019), con la regla de @FechaDeNacimiento en el backend: desde 1900 hasta hoy. El reloj
// de las pruebas marca el jueves 10 de diciembre de 2026 a las 9:00, en la hora local: así da lo mismo cuándo se
// ejecuten.
describe('fechaDeNacimiento', () => {
    // toFake: ['Date'] solo cambia la fecha y la hora; los temporizadores siguen siendo los de verdad.
    beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date(2026, 11, 10, 9, 0));
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it.each(['1900-01-01', '1990-03-12', '2024-02-29', '2026-12-10'])('acepta el %s', (dia) => {
        expect(avisoDe(fechaDeNacimiento, dia)).toBeUndefined();
    });

    // Un solo aviso por fecha, el que corresponde: cada regla corta la revisión.
    it.each([
        ['', 'La fecha de nacimiento es obligatoria'],
        [undefined, 'La fecha de nacimiento es obligatoria'],
        ['1990-02-30', 'Esa fecha no es válida'],
        ['2026-02-29', 'Esa fecha no es válida'],
        ['121231-03-12', 'Esa fecha no es válida'],
        ['1899-12-31', 'No puede ser antes de 1900'],
        ['2026-12-11', 'No puede ser una fecha futura'],
    ])('rechaza «%s»: %s', (dia, aviso) => {
        expect(fechaDeNacimiento.safeParse(dia).error?.issues.map((issue) => issue.message)).toEqual([aviso]);
    });
});

// Antes cada formulario tenía su copia de las reglas, y el alta de médicos decía «Requerido», «8 dígitos» o
// «Empieza en 9, 9 dígitos». Con los mismos datos mal escritos, todos tienen que avisar lo mismo.
describe('todos los formularios avisan lo mismo', () => {
    const MAL = { nombre: 'Lu', dni: '123', telefono: '123', correo: 'luis' };

    // El registro llama a sus campos nombreCompleto y dni; las altas, nombre y documento.
    it.each([
        ['el registro', registerSchema, 'nombreCompleto', 'dni'],
        ['el alta por mostrador', altaMostradorSchema, 'nombre', 'documento'],
        ['el alta de médicos', registrarMedicoSchema, 'nombre', 'documento'],
    ])('%s: el nombre y el DNI', (_, esquema, campoNombre, campoDni) => {
        const datos = { [campoNombre]: MAL.nombre, [campoDni]: MAL.dni };

        expect(avisoDelCampo(esquema, datos, campoNombre)).toBe('Mínimo 3 caracteres');
        expect(avisoDelCampo(esquema, datos, campoDni)).toBe('El DNI debe tener exactamente 8 dígitos');
    });

    it.each([
        ['el registro', registerSchema],
        ['el alta por mostrador', altaMostradorSchema],
        ['el alta de médicos', registrarMedicoSchema],
        ['el perfil del paciente', perfilPacienteSchema],
        ['el perfil del médico', perfilMedicoSchema],
    ])('%s: el teléfono', (_, esquema) => {
        expect(avisoDelCampo(esquema, { telefono: MAL.telefono }, 'telefono')).toBe(
            'Debe empezar con 9 y tener 9 dígitos'
        );
    });

    it.each([
        ['el registro', registerSchema, 'email'],
        ['el alta por mostrador', altaMostradorSchema, 'email'],
        ['el alta de médicos', registrarMedicoSchema, 'email'],
        ['el alta de usuarios', registrarUsuarioSchema, 'correo'],
    ])('%s: el correo', (_, esquema, campo) => {
        expect(avisoDelCampo(esquema, { [campo]: MAL.correo }, campo)).toBe('Correo inválido');
    });

    // El registro web, el alta por mostrador y «Mi perfil», para quien se registró antes de que se pidiera.
    it.each([
        ['el registro', registerSchema],
        ['el alta por mostrador', altaMostradorSchema],
        ['completar la fecha en «Mi perfil»', completarFechaDeNacimientoSchema],
    ])('%s: la fecha de nacimiento', (_, esquema) => {
        expect(avisoDelCampo(esquema, { fechaNacimiento: '' }, 'fechaNacimiento')).toBe(
            'La fecha de nacimiento es obligatoria'
        );
        expect(avisoDelCampo(esquema, { fechaNacimiento: '1899-12-31' }, 'fechaNacimiento')).toBe(
            'No puede ser antes de 1900'
        );
    });

    it('el alta de médicos pide elegir una especialidad', () => {
        expect(avisoDelCampo(registrarMedicoSchema, { especialidad: '' }, 'especialidad')).toBe(
            'Selecciona una especialidad'
        );
    });
});
