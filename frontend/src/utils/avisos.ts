import type { Appointment } from '@/types/appointment.types';
import { ESPECIALIDAD_TEXTO } from '@/utils/especialidades';
import { conArticulo, formatFecha } from '@/utils/formatFecha';

// Con quién y cuándo es una cita, para los avisos de la reserva, la del paciente y la de recepción: «con Rosa Quispe,
// de Dermatología, el 14 de diciembre de 2026 a la 1:00 p. m.». Sin punto final: la hora ya termina con el de
// «a. m.» o «p. m.».
export const conQuienYCuando = (cita: Appointment) => {
    const { fecha, hora } = formatFecha(cita.fecha);
    const especialidad = ESPECIALIDAD_TEXTO[cita.especialidad];
    return `con ${cita.medicoNombre}, de ${especialidad}, el ${fecha} a ${conArticulo(hora)}`;
};
