import { z } from 'zod';
import { direccionSchema } from '@/schemas/direccionSchema';

export const perfilMedicoSchema = z.object({
    telefono: z.string().regex(/^9\d{8}$/, 'Empieza en 9, 9 dígitos'),
    direccion: direccionSchema,
});

export type PerfilMedicoFormData = z.infer<typeof perfilMedicoSchema>;
