import { z } from 'zod';

// La dirección, la misma en los cuatro formularios que la piden: el registro, el alta por mostrador, el alta de
// médicos y el perfil del médico. Antes cada uno tenía su copia, y los mensajes se habían separado («El departamento
// es obligatorio» en unos, «Requerido» en otros). Sigue a DatosDireccion del backend: el número y el complemento son
// opcionales, y el código postal tiene 5 dígitos.
export const direccionSchema = z.object({
    calle: z.string().min(1, 'La calle es obligatoria'),
    numero: z.string().optional(),
    complemento: z.string().optional(),
    barrio: z.string().min(1, 'El barrio o distrito es obligatorio'),
    ciudad: z.string().min(1, 'La ciudad es obligatoria'),
    codigo_postal: z.string().regex(/^\d{5}$/, 'Código postal de 5 dígitos'),
    estado: z.string().min(1, 'El departamento es obligatorio'),
});

export type DireccionFormData = z.infer<typeof direccionSchema>;
