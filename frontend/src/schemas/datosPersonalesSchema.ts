import { z } from 'zod';
import { esDiaValido, hoy } from '@/utils/dias';

// Los datos de una persona, con las mismas reglas y los mismos avisos en todos los formularios que los piden: el
// registro, el alta por mostrador, el alta de médicos, los perfiles y el alta de usuarios. Antes cada formulario tenía
// su copia, y las del alta de médicos se habían quedado cortas («Requerido», «8 dígitos», «Empieza en 9, 9 dígitos»).

// Letras y espacios. Las letras incluyen las tildes, la ñ y la ü, como en Agüero o Argüelles. El tope de 100 es el
// de las columnas de nombre de las tablas (V1 y V2).
export const nombreCompleto = z
    .string()
    .min(3, 'Mínimo 3 caracteres')
    .max(100, 'Máximo 100 caracteres')
    .regex(/^[a-zA-ZáéíóúüÁÉÍÓÚÜñÑ\s]+$/, 'Solo se permiten letras y espacios');

export const dni = z.string().regex(/^\d{8}$/, 'El DNI debe tener exactamente 8 dígitos');

// Un celular de Perú: 9 dígitos, y el primero es 9.
export const celular = z.string().regex(/^9\d{8}$/, 'Debe empezar con 9 y tener 9 dígitos');

// El tope de 100 es el de las columnas de correo (V1, V2 y V3).
export const correo = z.email('Correo inválido').max(100, 'Máximo 100 caracteres');

// La fecha de nacimiento (ADR 0019), como la manda el calendario: AAAA-MM-DD. Obligatoria, desde 1900 hasta hoy,
// como @FechaDeNacimiento en el backend. abort: true corta la revisión en la primera regla que falla: así sale un
// solo aviso, el que corresponde.
export const PRIMER_DIA_DE_NACIMIENTO = '1900-01-01';
export const fechaDeNacimiento = z
    .string({ error: 'La fecha de nacimiento es obligatoria' })
    .min(1, { error: 'La fecha de nacimiento es obligatoria', abort: true })
    .refine(esDiaValido, { error: 'Esa fecha no es válida', abort: true })
    .refine((dia) => dia >= PRIMER_DIA_DE_NACIMIENTO, { error: 'No puede ser antes de 1900', abort: true })
    .refine((dia) => dia <= hoy(), { error: 'No puede ser una fecha futura', abort: true });
