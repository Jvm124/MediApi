import { z } from 'zod';

// Las reglas de la reserva (ADR 0015). Las decide el backend, con los validadores de domain/consulta/validaciones;
// el formulario las repite para avisar antes de enviar. Si cambia alguna, hay que cambiarla en los dos lados.

// Cada consulta dura una hora y empieza en punto: la primera a las 7:00 y la última a las 17:00, porque la clínica
// cierra a las 18:00 (ValidadorFueraHorarioConsultas y ValidadorConsultaALaHoraEnPunto).
const PRIMERA_HORA = 7;
const ULTIMA_HORA = 17;
// Hasta cuántos días desde hoy se puede reservar (ValidadorConsultaDentroDeLaAgenda).
export const DIAS_DE_AGENDA = 90;
// La anticipación mínima (ValidadorConsultaConAnticipacion).
const MIN_ANTICIPACION_MS = 30 * 60 * 1000;

// Las horas de la lista, como las envía el formulario: '07:00', '08:00'… hasta '17:00'.
export const HORAS_DE_CONSULTA = Array.from(
    { length: ULTIMA_HORA - PRIMERA_HORA + 1 },
    (_, i) => `${String(PRIMERA_HORA + i).padStart(2, '0')}:00`,
);

const dosCifras = (n: number) => String(n).padStart(2, '0');

// Un día como lo usa <input type="date">: AAAA-MM-DD, con la fecha del navegador. No sirve toISOString(), que da la
// fecha en UTC: en Lima, desde las 7 de la noche ya diría mañana.
const comoDia = (fecha: Date) =>
    `${fecha.getFullYear()}-${dosCifras(fecha.getMonth() + 1)}-${dosCifras(fecha.getDate())}`;

// El primer día que se puede elegir, hoy, y el último, dentro de DIAS_DE_AGENDA días.
export const primerDia = () => comoDia(new Date());
export const ultimoDia = () => {
    const fecha = new Date();
    fecha.setDate(fecha.getDate() + DIAS_DE_AGENDA);
    return comoDia(fecha);
};

// Una fecha que existe, con año de 4 cifras. El calendario deja escribir años como 121231, y antes eso terminaba en
// el mensaje de los 30 minutos. Con «T00:00», new Date() la lee en la hora local; si al volver a escribirla no sale
// igual, esa fecha no existe.
const esDiaValido = (dia: string) =>
    /^\d{4}-\d{2}-\d{2}$/.test(dia) && comoDia(new Date(`${dia}T00:00`)) === dia;

export const reservarSchema = z
    .object({
        idMedico: z
            .string({ error: 'Selecciona un médico' })
            .min(1, 'Selecciona un médico')
            .transform(Number),

        // abort: true corta la revisión en la primera regla que falla. Así sale un solo mensaje, el que corresponde,
        // y la regla de los 30 minutos, más abajo, solo mira días y horas que ya son válidos.
        dia: z
            .string()
            .min(1, { error: 'Elige el día', abort: true })
            .refine(esDiaValido, { error: 'Esa fecha no es válida', abort: true })
            .refine((dia) => dia >= primerDia(), { error: 'Ese día ya pasó', abort: true })
            .refine((dia) => dia <= ultimoDia(), {
                error: `Solo puedes reservar para los próximos ${DIAS_DE_AGENDA} días`,
                abort: true,
            })
            .refine((dia) => new Date(`${dia}T00:00`).getDay() !== 0, {
                error: 'La clínica no atiende los domingos',
                abort: true,
            }),

        hora: z.string().refine((hora) => HORAS_DE_CONSULTA.includes(hora), { error: 'Elige la hora', abort: true }),
    })
    // Hoy solo valen las horas que todavía no llegan, con 30 minutos de anticipación.
    .refine(({ dia, hora }) => new Date(`${dia}T${hora}`).getTime() >= Date.now() + MIN_ANTICIPACION_MS, {
        error: 'Esa hora ya pasó o falta menos de 30 minutos',
        path: ['hora'],
    })
    // Lo que se envía al backend: el día y la hora juntos, como antes («2026-12-10T10:00»).
    .transform(({ idMedico, dia, hora }) => ({ idMedico, fecha: `${dia}T${hora}` }));

export type ReservarFormInput = z.input<typeof reservarSchema>;
export type ReservarFormData = z.output<typeof reservarSchema>;

// El formulario vacío. Se le pasa a useForm y a reset() a propósito: sin valores, reset() vacía los campos sin que
// React lo vea, como en el alta por mostrador, y la lista de horas mostraría la primera en vez de «Elige la hora».
export const RESERVA_VACIA: ReservarFormInput = { idMedico: '', dia: '', hora: '' };
