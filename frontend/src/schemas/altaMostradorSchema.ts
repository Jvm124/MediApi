import { z } from 'zod';
import { direccionSchema } from '@/schemas/direccionSchema';
import { celular, correo, dni, nombreCompleto } from '@/schemas/datosPersonalesSchema';

// Alta por mostrador (POST /pacientes/registro-staff). Las reglas y los mensajes son los del registro de
// pacientes (datosPersonalesSchema), sin contraseña ni términos: este paciente no tiene cuenta web.
export const altaMostradorSchema = z.object({
    nombre: nombreCompleto,
    documento: dni,
    telefono: celular,
    // Obligatorio, como en el backend y en la tabla pacientes (V2: email NOT NULL UNIQUE). Ver el ADR 0007.
    email: correo,
    direccion: direccionSchema,
});

export type AltaMostradorFormData = z.infer<typeof altaMostradorSchema>;
