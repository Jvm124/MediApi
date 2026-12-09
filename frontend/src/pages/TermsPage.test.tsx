import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import TermsPage from '@/pages/TermsPage';
import { useAuth } from '@/hooks/useAuth';
import { sesion } from '@/test/sesion';

// La barra de arriba mira si hay sesión: aquí no ha entrado nadie.
vi.mock('@/hooks/useAuth', () => ({ useAuth: vi.fn() }));

// Mientras el texto sea un borrador, la página tiene que decirlo (ver docs/ideas/ideas-y-debates.md).
describe('TermsPage', () => {
    it('avisa que es un borrador, y tiene los términos y la política de privacidad', () => {
        vi.mocked(useAuth).mockReturnValue(sesion(null));
        render(
            <MemoryRouter>
                <TermsPage />
            </MemoryRouter>
        );

        expect(screen.getByRole('note')).toHaveTextContent('Borrador');
        expect(screen.getByRole('heading', { level: 2, name: 'Términos y condiciones' })).toBeInTheDocument();
        expect(screen.getByRole('heading', { level: 2, name: 'Política de privacidad' })).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Política de privacidad' })).toHaveAttribute('href', '#privacidad');
    });
});
