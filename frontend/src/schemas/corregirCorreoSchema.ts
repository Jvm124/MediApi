import { z } from 'zod';
import { altaMostradorSchema } from '@/schemas/altaMostradorSchema';

// El correo corregido de un paciente sin cuenta web (PUT /pacientes/{id}/correo, docs/adr/0012). pick() toma solo el
// campo email del alta por mostrador: la misma regla y el mismo mensaje.
export const corregirCorreoSchema = altaMostradorSchema.pick({ email: true });

export type CorregirCorreoFormData = z.infer<typeof corregirCorreoSchema>;
