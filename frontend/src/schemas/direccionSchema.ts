import { z } from 'zod';
import type { DatosDireccion } from '@/types/auth.types';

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

// Una dirección guardada, lista para un formulario que se abre con datos (los perfiles). Las tablas (V1 y V2) dejan
// el número y el complemento en null, y el backend los manda así. El formulario necesita texto: con un null, zod
// rechazaría un campo que se ve vacío, y no se podría guardar (pasaba en el perfil del médico).
export const direccionDelFormulario = (direccion: DatosDireccion): DireccionFormData => ({
    ...direccion,
    numero: direccion.numero ?? '',
    complemento: direccion.complemento ?? '',
});
