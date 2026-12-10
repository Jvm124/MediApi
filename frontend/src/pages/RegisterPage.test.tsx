import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import RegisterPage from '@/pages/RegisterPage';
import { useAuth } from '@/hooks/useAuth';
import { sesion } from '@/test/sesion';

// La sesión es simulada: register no llama al backend.
vi.mock('@/hooks/useAuth', () => ({ useAuth: vi.fn() }));

const dibujar = () => {
    const sinSesion = sesion(null);
    vi.mocked(useAuth).mockReturnValue(sinSesion);
    render(
        <MemoryRouter>
            <RegisterPage />
        </MemoryRouter>
    );
    return sinSesion;
};

// Llena el registro con datos válidos y esa fecha de nacimiento ('' la deja vacía), y lo envía.
const registrarme = async (fechaNacimiento: string) => {
    const usuario = userEvent.setup();
    const escribir = (nombre: string, texto: string) => usuario.type(screen.getByPlaceholderText(nombre), texto);
    await escribir('Nombre completo', 'Luis Paredes');
    await escribir('DNI', '41234567');
    if (fechaNacimiento) await usuario.type(screen.getByLabelText('Fecha de nacimiento'), fechaNacimiento);
    await escribir('Teléfono', '987654321');
    await escribir('Correo electrónico', 'luis.paredes@ejemplo.com');
    await escribir('Contraseña', 'Clave-de-prueba-1');
    await escribir('Repetir contraseña', 'Clave-de-prueba-1');
    await escribir('Calle / Av.', 'Av. Arequipa');
    await escribir('Barrio / Distrito', 'Miraflores');
    await escribir('Ciudad', 'Lima');
    await escribir('Código postal', '15074');
    await escribir('Departamento', 'Lima');
    await usuario.click(screen.getByRole('checkbox'));
    await usuario.click(screen.getByRole('button', { name: 'Registrarme' }));
};

// El registro web pide la fecha de nacimiento (docs/adr/0019).
describe('RegisterPage', () => {
    // El reloj de estas pruebas marca el jueves 10 de diciembre de 2026 a las 9:00, en la hora local.
    beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date(2026, 11, 10, 9, 0));
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('pide la fecha con su nombre arriba, entre 1900 y hoy', () => {
        dibujar();

        const campo = screen.getByLabelText('Fecha de nacimiento');
        expect(campo).toHaveAttribute('type', 'date');
        expect(campo).toHaveAttribute('min', '1900-01-01');
        expect(campo).toHaveAttribute('max', '2026-12-10');
    });

    it('registra con la fecha de nacimiento', async () => {
        const { register } = dibujar();

        await registrarme('1990-03-12');

        expect(register).toHaveBeenCalledWith(
            expect.objectContaining({ dni: '41234567', fechaNacimiento: '1990-03-12' })
        );
    });

    it('sin la fecha no registra, y lo dice', async () => {
        const { register } = dibujar();

        await registrarme('');

        expect(await screen.findByText('La fecha de nacimiento es obligatoria')).toBeInTheDocument();
        expect(register).not.toHaveBeenCalled();
    });
});
