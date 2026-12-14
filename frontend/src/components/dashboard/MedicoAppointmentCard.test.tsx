import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import MedicoAppointmentCard from '@/components/dashboard/MedicoAppointmentCard';
import type { MedicoAppointment } from '@/types/appointment.types';

const CONSULTA: MedicoAppointment = {
    id: 10,
    idPaciente: 2,
    pacienteNombre: 'Luis Pérez',
    pacienteEdad: 36,
    idMedico: 1,
    fecha: '2026-12-14T10:00:00',
    estado: 'PROGRAMADA',
};

const dibujar = (pacienteEdad: number | null) =>
    render(
        <MedicoAppointmentCard
            appointment={{ ...CONSULTA, pacienteEdad }}
            ahora={0}
            onAtender={() => {}}
            atendiendo={false}
        />
    );

// En su agenda, el médico ve la edad de cada paciente, no su fecha de nacimiento (docs/adr/0019).
describe('MedicoAppointmentCard', () => {
    it.each([
        [36, 'Luis Pérez, 36 años'],
        [1, 'Luis Pérez, 1 año'],
        [0, 'Luis Pérez, menos de 1 año'],
        // Si se registró antes de que se pidiera la fecha y todavía no la completó, no se sabe su edad.
        [null, 'Luis Pérez'],
    ])('con la edad %s, dice «%s»', (edad, texto) => {
        dibujar(edad);

        expect(screen.getByRole('heading', { level: 3 }).textContent).toBe(texto);
    });
});
