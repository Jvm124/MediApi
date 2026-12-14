import { z } from 'zod';
import { direccionSchema } from '@/schemas/direccionSchema';
import { celular } from '@/schemas/datosPersonalesSchema';

// «Mi perfil» del paciente: lo que puede corregir, su teléfono y su dirección (docs/adr/0017). El teléfono lleva el
// mismo aviso que en el registro.
export const perfilPacienteSchema = z.object({
    telefono: celular,
    direccion: direccionSchema,
});

export type PerfilPacienteFormData = z.infer<typeof perfilPacienteSchema>;
