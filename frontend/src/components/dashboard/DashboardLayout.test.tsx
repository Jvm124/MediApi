import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Users } from 'lucide-react';
import { describe, expect, it, vi } from 'vitest';
import DashboardLayout from '@/components/dashboard/DashboardLayout';
import { useAuth } from '@/hooks/useAuth';
import { cuenta, sesion } from '@/test/sesion';

vi.mock('@/hooks/useAuth', () => ({ useAuth: vi.fn() }));

const dibujar = () =>
    render(
        <MemoryRouter>
            <DashboardLayout title="Panel" navItems={[{ label: 'Inicio', to: '/', icon: Users }]}>
                <p>Contenido</p>
            </DashboardLayout>
        </MemoryRouter>
    );

// Arriba a la derecha, el panel dice quién entró: el círculo con sus iniciales y, al lado, su nombre y su rol.
describe('DashboardLayout', () => {
    it('con nombre, muestra las iniciales de sus dos primeras palabras, el nombre y el rol', () => {
        vi.mocked(useAuth).mockReturnValue(sesion(cuenta('MEDICO', 'Martín Aguirre Soto', 'martin@ejemplo.com')));
        dibujar();

        expect(screen.getByText('MA')).toBeInTheDocument();
        expect(screen.getByText('Martín Aguirre Soto')).toBeInTheDocument();
        expect(screen.getByText('Médico')).toBeInTheDocument();
    });

    it('sin nombre, como el administrador, usa su correo: antes el círculo salía vacío', () => {
        vi.mocked(useAuth).mockReturnValue(sesion(cuenta('ADMINISTRADOR', '', 'admin@ejemplo.com')));
        dibujar();

        expect(screen.getByText('A')).toBeInTheDocument();
        expect(screen.getByText('admin@ejemplo.com')).toBeInTheDocument();
        expect(screen.getByText('Administrador')).toBeInTheDocument();
    });
});
