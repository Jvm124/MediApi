import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import Navbar from '@/components/layout/Navbar';
import { useAuth } from '@/hooks/useAuth';
import { cuenta, sesion } from '@/test/sesion';

// La sesión es simulada: cada prueba dice si hay alguien dentro.
vi.mock('@/hooks/useAuth', () => ({ useAuth: vi.fn() }));

const dibujar = () =>
    render(
        <MemoryRouter>
            <Navbar />
        </MemoryRouter>
    );

describe('Navbar', () => {
    it('sin sesión, ofrece entrar', () => {
        vi.mocked(useAuth).mockReturnValue(sesion(null));
        dibujar();

        expect(screen.getByRole('link', { name: 'Ingresar' })).toHaveAttribute('href', '/login');
        expect(screen.queryByRole('link', { name: 'Mi panel' })).not.toBeInTheDocument();
    });

    it('con la sesión abierta, lleva al panel de su rol en vez de ofrecer entrar', () => {
        vi.mocked(useAuth).mockReturnValue(sesion(cuenta('MEDICO', 'Martín Aguirre')));
        dibujar();

        expect(screen.getByRole('link', { name: 'Mi panel' })).toHaveAttribute('href', '/medico');
        expect(screen.queryByRole('link', { name: 'Ingresar' })).not.toBeInTheDocument();
    });

    it('mientras revisa el token guardado, no muestra ninguno de los dos', () => {
        vi.mocked(useAuth).mockReturnValue(sesion(null, true));
        dibujar();

        expect(screen.queryByRole('link', { name: 'Ingresar' })).not.toBeInTheDocument();
        expect(screen.queryByRole('link', { name: 'Mi panel' })).not.toBeInTheDocument();
    });

    // La portada ya no tiene noticias (docs/adr/0024), y la barra tampoco las ofrece.
    it('«Sobre nosotros» lleva a su sección de la portada, desde cualquier página, y no hay «Noticias»', () => {
        vi.mocked(useAuth).mockReturnValue(sesion(null));
        dibujar();

        expect(screen.getByRole('link', { name: 'Sobre nosotros' })).toHaveAttribute('href', '/#about');
        expect(screen.queryByRole('link', { name: 'Noticias' })).not.toBeInTheDocument();
    });
});
