import { z } from 'zod';
import { contraseniaSegura } from '@/schemas/contraseniaSchema';
import { direccionSchema } from '@/schemas/direccionSchema';
import { celular, correo, dni, fechaDeNacimiento, nombreCompleto } from '@/schemas/datosPersonalesSchema';

export const registerSchema = z
    .object({
        nombreCompleto,
        dni,
        fechaNacimiento: fechaDeNacimiento,
        telefono: celular,
        email: correo,
        password: contraseniaSegura,
        confirmPassword: z.string(),
        direccion: direccionSchema,
        acceptTerms: z.boolean().refine((v) => v === true, {
            message: 'Debes aceptar los términos y condiciones',
        }),
    })
    .refine((data) => data.password === data.confirmPassword, {
        message: 'Las contraseñas no coinciden',
        path: ['confirmPassword'],
    });

export type RegisterFormData = z.infer<typeof registerSchema>;