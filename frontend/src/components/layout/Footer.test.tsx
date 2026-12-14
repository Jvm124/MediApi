import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import Footer from '@/components/layout/Footer';

describe('Footer', () => {
    // Hallazgo 20 de la prueba con Docker (docs/adr/0024): MediApi no es una clínica real, así que el pie no muestra
    // una dirección inventada ni la imagen de un Libro de Reclamaciones que no abría nada.
    it('dice que MediApi es un proyecto de práctica, sin dirección ni Libro de Reclamaciones', () => {
        render(<Footer />);

        expect(screen.getByRole('heading', { name: 'Sobre este sitio' })).toBeInTheDocument();
        expect(screen.getByText('MediApi es un proyecto de práctica: no es una clínica real.')).toBeInTheDocument();
        expect(screen.queryByRole('heading', { name: 'Dirección' })).not.toBeInTheDocument();
        expect(screen.queryByText(/Lima Metropolitana/)).not.toBeInTheDocument();
        expect(screen.queryAllByRole('img')).toHaveLength(0);
    });
});
