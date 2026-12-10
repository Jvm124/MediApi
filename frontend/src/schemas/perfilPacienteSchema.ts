import { z } from 'zod';
import { direccionSchema } from '@/schemas/direccionSchema';
import { celular, fechaDeNacimiento } from '@/schemas/datosPersonalesSchema';

// «Mi perfil» del paciente: lo que puede corregir, su teléfono y su dirección (docs/adr/0017). El teléfono lleva el
// mismo aviso que en el registro.
export const perfilPacienteSchema = z.object({
    telefono: celular,
    direccion: direccionSchema,
});

export type PerfilPacienteFormData = z.infer<typeof perfilPacienteSchema>;

// La fecha de nacimiento que completa, una sola vez, quien se registró antes de que se pidiera (ADR 0019).
export const completarFechaDeNacimientoSchema = z.object({ fechaNacimiento: fechaDeNacimiento });

export type CompletarFechaDeNacimientoFormData = z.infer<typeof completarFechaDeNacimientoSchema>;
