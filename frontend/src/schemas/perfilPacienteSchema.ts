import { z } from 'zod';
import { direccionSchema } from '@/schemas/direccionSchema';

// «Mi perfil» del paciente: lo que puede corregir, su teléfono y su dirección (docs/adr/0017). El teléfono lleva el
// mismo aviso que en el registro.
export const perfilPacienteSchema = z.object({
    telefono: z.string().regex(/^9\d{8}$/, 'Debe empezar con 9 y tener 9 dígitos'),
    direccion: direccionSchema,
});

export type PerfilPacienteFormData = z.infer<typeof perfilPacienteSchema>;
