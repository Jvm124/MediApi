import { z } from 'zod';
import { registrarMedicoSchema } from '@/schemas/registrarMedicoSchema';

// Lo que el administrador corrige de un médico (docs/adr/0022): los mismos campos, reglas y avisos que el alta,
// menos el correo, el DNI y la contraseña, que no cambian desde aquí.
export const editarMedicoSchema = registrarMedicoSchema.pick({
    nombre: true,
    especialidad: true,
    telefono: true,
    direccion: true,
});

// Lo que tiene el formulario mientras se llena (la especialidad es un texto) y lo que sale al validarlo.
export type EditarMedicoFormInput = z.input<typeof editarMedicoSchema>;
export type EditarMedicoFormData = z.output<typeof editarMedicoSchema>;
