import { describe, expect, it } from 'vitest';
import { conQuienYCuando } from '@/utils/avisos';
import type { Appointment } from '@/types/appointment.types';

const cita = (fecha: string): Appointment => ({
    id: 30,
    idMedico: 5,
    medicoNombre: 'Rosa Quispe',
    especialidad: 'DERMATOLOGIA',
    idPaciente: 2,
    fecha,
    estado: 'PROGRAMADA',
});

// La hora termina en «a. m.» o «p. m.», con espacios que cambian según la versión de Intl: se compara hasta los
// minutos.
describe('conQuienYCuando', () => {
    it('dice con quién, de qué especialidad, qué día y a qué hora', () => {
        expect(conQuienYCuando(cita('2026-12-14T10:00:00'))).toMatch(
            /^con Rosa Quispe, de Dermatología, el 14 de diciembre de 2026 a las 10:00/
        );
    });

    it('a la 1:00 dice «la», no «las»', () => {
        expect(conQuienYCuando(cita('2026-12-14T13:00:00'))).toMatch(/ el 14 de diciembre de 2026 a la 1:00/);
    });
});
