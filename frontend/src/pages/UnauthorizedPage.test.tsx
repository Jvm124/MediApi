import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import UnauthorizedPage from '@/pages/UnauthorizedPage';
import { useAuth } from '@/hooks/useAuth';
import { cuenta, sesion } from '@/test/sesion';

vi.mock('@/hooks/useAuth', () => ({ useAuth: vi.fn() }));

const dibujar = () =>
    render(
        <MemoryRouter>
            <UnauthorizedPage />
        </MemoryRouter>
    );

describe('UnauthorizedPage', () => {
    it('con la sesión abierta, vuelve al panel de su rol y no al login', () => {
        vi.mocked(useAuth).mockReturnValue(sesion(cuenta('RECEPCIONISTA', '', 'recepcion@ejemplo.com')));
        dibujar();

        expect(screen.getByRole('link', { name: 'Volver a mi panel' })).toHaveAttribute('href', '/recepcion');
    });

    it('sin sesión, vuelve a la portada', () => {
        vi.mocked(useAuth).mockReturnValue(sesion(null));
        dibujar();

        expect(screen.getByRole('link', { name: 'Volver al inicio' })).toHaveAttribute('href', '/');
    });
});
