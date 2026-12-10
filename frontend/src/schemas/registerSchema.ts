import { z } from 'zod';
import { contraseniaSegura } from '@/schemas/contraseniaSchema';
import { direccionSchema } from '@/schemas/direccionSchema';

export const registerSchema = z
    .object({
        nombreCompleto: z
            .string()
            .min(3, 'Mínimo 3 caracteres')
            .max(100, 'Máximo 100 caracteres')
            .regex(/^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+$/, 'Solo se permiten letras y espacios'),
        dni: z.string().regex(/^\d{8}$/, 'El DNI debe tener exactamente 8 dígitos'),
        telefono: z.string().regex(/^9\d{8}$/, 'Debe empezar con 9 y tener 9 dígitos'),
        email: z.string().email('Correo inválido').max(100),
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