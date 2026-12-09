import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { reservarSchema } from '@/schemas/reservarSchema';

// El reloj de las pruebas marca el miércoles 9 de diciembre de 2026 a las 9:00, en la hora local: así da lo mismo
// cuándo se ejecuten. Con 90 días de agenda, el último día que se puede reservar es el martes 9 de marzo de 2027.
const AHORA = new Date(2026, 11, 9, 9, 0);

// Lo que mostraría el formulario: el mensaje de cada campo con error, o {} si la reserva vale.
const erroresDe = (dia: string, hora = '10:00') => {
    const issues = reservarSchema.safeParse({ idMedico: '3', dia, hora }).error?.issues ?? [];
    return Object.fromEntries(issues.map((issue) => [issue.path.join('.'), issue.message]));
};

// Las mismas reglas que los validadores de la reserva en el backend (ADR 0015).
describe('reservarSchema', () => {
    // toFake: ['Date'] solo cambia la fecha y la hora; los temporizadores siguen siendo los de verdad.
    beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(AHORA);
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('junta el día y la hora en la fecha que espera el backend', () => {
        expect(reservarSchema.parse({ idMedico: '3', dia: '2026-12-10', hora: '10:00' })).toEqual({
            idMedico: 3,
            fecha: '2026-12-10T10:00',
        });
    });

    it.each([
        ['', 'Elige el día'],
        ['121231-12-12', 'Esa fecha no es válida'], // el año de 6 cifras de la prueba con Docker
        ['2026-12-08', 'Ese día ya pasó'],
        ['2027-03-10', 'Solo puedes reservar para los próximos 90 días'],
        ['2222-02-12', 'Solo puedes reservar para los próximos 90 días'], // la cita que se guardó en esa prueba
        ['2026-12-13', 'La clínica no atiende los domingos'],
    ])('rechaza el día «%s»: %s', (dia, mensaje) => {
        expect(erroresDe(dia)).toEqual({ dia: mensaje });
    });

    it('acepta la última hora del último día de la agenda', () => {
        expect(erroresDe('2027-03-09', '17:00')).toEqual({});
    });

    it.each(['', '10:30', '06:00', '18:00'])('rechaza la hora «%s», que no está en la lista', (hora) => {
        expect(erroresDe('2026-12-10', hora)).toEqual({ hora: 'Elige la hora' });
    });

    it('hoy solo acepta las horas que faltan, con 30 minutos de anticipación', () => {
        expect(erroresDe('2026-12-09', '09:00')).toEqual({ hora: 'Esa hora ya pasó o falta menos de 30 minutos' });
        expect(erroresDe('2026-12-09', '10:00')).toEqual({});
    });
});
