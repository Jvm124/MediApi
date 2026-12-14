import { z } from 'zod';
import { contraseniaSegura } from '@/schemas/contraseniaSchema';
import { direccionSchema } from '@/schemas/direccionSchema';
import { celular, correo, dni, nombreCompleto } from '@/schemas/datosPersonalesSchema';
import { ESPECIALIDADES } from '@/utils/especialidades';

// Las mismas reglas y los mismos avisos que el registro de pacientes (datosPersonalesSchema).
export const registrarMedicoSchema = z.object({
    nombre: nombreCompleto,
    email: correo,
    telefono: celular,
    documento: dni,
    // Como el rol en el alta de usuarios: el select da un texto, y '' es «sin elegir». Al validar, ese texto tiene
    // que ser una de las especialidades: las mismas que ofrece el select.
    especialidad: z.string().pipe(z.enum(ESPECIALIDADES, { error: 'Selecciona una especialidad' })),
    contrasenia: contraseniaSegura,
    direccion: direccionSchema,
});

// Lo que tiene el formulario mientras se llena (la especialidad es un texto) y lo que sale al validarlo.
export type RegistrarMedicoFormInput = z.input<typeof registrarMedicoSchema>;
export type RegistrarMedicoFormData = z.output<typeof registrarMedicoSchema>;
