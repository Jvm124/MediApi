import { z } from 'zod';
import { contraseniaSegura } from '@/schemas/contraseniaSchema';
import { direccionSchema } from '@/schemas/direccionSchema';
import { ESPECIALIDADES } from '@/utils/especialidades';

export const registrarMedicoSchema = z.object({
    nombre: z.string().min(1, 'Requerido'),
    email: z.email('Correo inválido'),
    telefono: z.string().regex(/^9\d{8}$/, 'Empieza en 9, 9 dígitos'),
    documento: z.string().regex(/^\d{8}$/, '8 dígitos'),
    // Como el rol en el alta de usuarios: el select da un texto, y '' es «sin elegir». Al validar, ese texto tiene
    // que ser una de las especialidades: las mismas que ofrece el select.
    especialidad: z.string().pipe(z.enum(ESPECIALIDADES, { error: 'Selecciona especialidad' })),
    contrasenia: contraseniaSegura,
    direccion: direccionSchema,
});

// Lo que tiene el formulario mientras se llena (la especialidad es un texto) y lo que sale al validarlo.
export type RegistrarMedicoFormInput = z.input<typeof registrarMedicoSchema>;
export type RegistrarMedicoFormData = z.output<typeof registrarMedicoSchema>;
