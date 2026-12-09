import { render, screen, within } from '@testing-library/react';
import { useForm } from 'react-hook-form';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DiaYHoraDeLaConsulta from '@/components/dashboard/DiaYHoraDeLaConsulta';
import { RESERVA_VACIA, type ReservarFormInput } from '@/schemas/reservarSchema';

// El componente necesita register y errors de un formulario: este es el más pequeño posible.
const Formulario = () => {
    const {
        register,
        formState: { errors },
    } = useForm<ReservarFormInput>({ defaultValues: RESERVA_VACIA });
    return <DiaYHoraDeLaConsulta register={register} errors={errors} />;
};

describe('DiaYHoraDeLaConsulta', () => {
    // Hoy es el 9 de diciembre de 2026, como en reservarSchema.test.ts.
    beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date(2026, 11, 9, 9, 0));
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('el calendario va de hoy al último día de la agenda', () => {
        render(<Formulario />);

        const dia = screen.getByLabelText('Día');
        expect(dia).toHaveAttribute('type', 'date');
        expect(dia).toHaveAttribute('min', '2026-12-09');
        expect(dia).toHaveAttribute('max', '2027-03-09');
    });

    it('la lista empieza en «Elige la hora» y solo tiene horas en punto, de 7:00 a 17:00', () => {
        render(<Formulario />);

        const hora = screen.getByLabelText('Hora');
        expect(hora).toHaveDisplayValue('Elige la hora');

        const valores = within(hora)
            .getAllByRole('option')
            .map((opcion) => (opcion as HTMLOptionElement).value);
        expect(valores).toEqual([
            '',
            '07:00', '08:00', '09:00', '10:00', '11:00', '12:00',
            '13:00', '14:00', '15:00', '16:00', '17:00',
        ]);
    });
});
