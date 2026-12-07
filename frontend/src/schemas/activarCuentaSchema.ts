import { z } from 'zod';
import { contraseniaSegura } from '@/schemas/contraseniaSchema';

// Activar la cuenta web de un paciente registrado en recepción (POST /pacientes/activar-cuenta, BUG-11). Los mensajes
// del DNI, la contraseña y los términos son los del registro (registerSchema).

// Los caracteres de los códigos, los mismos que en el backend
// (backend/src/main/java/com/voll/api/domain/paciente/CodigoDeActivacion.java). No están 0, O, 1, I ni L, que se
// confunden al leerlos.
const ALFABETO = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const LARGO = 8;

// El código como lo compara el backend: sin espacios ni guiones, y en mayúsculas. Así «k7mx 3qpa» vale lo mismo que
// K7MX-3QPA.
const normalizarCodigo = (escrito: string): string => escrito.replace(/[\s-]/g, '').toUpperCase();

export const activarCuentaSchema = z
    .object({
        documento: z.string().regex(/^\d{8}$/, 'El DNI debe tener exactamente 8 dígitos'),
        // transform limpia el código y pipe revisa lo que queda, así que onSubmit ya lo recibe limpio: K7MX3QPA.
        // Un código mal escrito se avisa aquí, sin enviarlo: en el backend, cada código equivocado cuenta como un
        // intento fallido, y con 5 ese DNI queda bloqueado 15 minutos.
        codigo: z
            .string()
            .transform(normalizarCodigo)
            .pipe(
                z
                    .string()
                    .min(1, 'Escribe el código que te dieron en recepción')
                    .length(LARGO, 'El código tiene 8 caracteres, como K7MX-3QPA')
                    .refine(
                        (codigo) => [...codigo].every((caracter) => ALFABETO.includes(caracter)),
                        'Revisa el código: solo lleva letras y números, sin 0, O, 1, I ni L'
                    )
            ),
        contrasenia: contraseniaSegura,
        repetirContrasenia: z.string(),
        aceptaTerminos: z.boolean().refine((v) => v === true, {
            message: 'Debes aceptar los términos y condiciones',
        }),
    })
    .refine((data) => data.contrasenia === data.repetirContrasenia, {
        message: 'Las contraseñas no coinciden',
        path: ['repetirContrasenia'],
    });

export type ActivarCuentaFormData = z.infer<typeof activarCuentaSchema>;
