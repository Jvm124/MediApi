import { z } from 'zod';
import { direccionSchema } from '@/schemas/direccionSchema';
import { celular } from '@/schemas/datosPersonalesSchema';

// «Mi perfil» del médico: lo que puede cambiar, su teléfono y su dirección. Los mismos avisos que el del paciente.
export const perfilMedicoSchema = z.object({
    telefono: celular,
    direccion: direccionSchema,
});

export type PerfilMedicoFormData = z.infer<typeof perfilMedicoSchema>;
