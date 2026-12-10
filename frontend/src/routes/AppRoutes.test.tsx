import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import AppRoutes from '@/routes/AppRoutes';
import { useAuth } from '@/hooks/useAuth';
import { cuenta, sesion } from '@/test/sesion';

vi.mock('@/hooks/useAuth', () => ({ useAuth: vi.fn() }));
// Los paneles piden datos al backend. Aquí basta con saber a cuál se llegó: cada uno se cambia por un texto.
vi.mock('@/pages/MedicoDashboardPage', () => ({ default: () => 'Panel del médico' }));
vi.mock('@/pages/DashboardPage', () => ({ default: () => 'Panel del paciente' }));
vi.mock('@/pages/PacientePerfilPage', () => ({ default: () => 'Perfil del paciente' }));
vi.mock('@/pages/AdminCancelacionesPage', () => ({ default: () => 'Pedidos de cancelación' }));
vi.mock('@/pages/AdminMedicoEditarPage', () => ({ default: () => 'Editar médico' }));

const MEDICO = cuenta('MEDICO', 'Martín Aguirre');

const app = (ruta: string) => (
    <MemoryRouter initialEntries={[ruta]}>
        <AppRoutes />
    </MemoryRouter>
);

// Las páginas para entrar o registrarse son solo para quien no tiene sesión (SoloSinSesion).
describe('AppRoutes', () => {
    it.each(['/login', '/register'])('con la sesión abierta, %s lleva al panel de su rol', async (ruta) => {
        vi.mocked(useAuth).mockReturnValue(sesion(MEDICO));
        render(app(ruta));

        expect(await screen.findByText('Panel del médico')).toBeInTheDocument();
    });

    it('al iniciar sesión, el login lleva al panel de su rol', async () => {
        vi.mocked(useAuth).mockReturnValue(sesion(null));
        const { rerender } = render(app('/login'));
        expect(screen.getByRole('button', { name: 'Acceder' })).toBeInTheDocument();

        // Lo que pasa al iniciar sesión: AuthProvider guarda el usuario y la página se vuelve a dibujar.
        vi.mocked(useAuth).mockReturnValue(sesion(cuenta('PACIENTE', 'Luis Paredes')));
        rerender(app('/login'));

        expect(await screen.findByText('Panel del paciente')).toBeInTheDocument();
    });

    it('mientras revisa el token guardado, todavía no muestra el formulario', () => {
        vi.mocked(useAuth).mockReturnValue(sesion(null, true));
        render(app('/login'));

        expect(screen.queryByRole('button', { name: 'Acceder' })).not.toBeInTheDocument();
    });

    it('el paciente abre «Mi perfil» en /paciente/perfil', async () => {
        vi.mocked(useAuth).mockReturnValue(sesion(cuenta('PACIENTE', 'Luis Paredes')));
        render(app('/paciente/perfil'));

        expect(await screen.findByText('Perfil del paciente')).toBeInTheDocument();
    });

    it('«Mi perfil» del paciente no es para otros roles: un médico llega a la página 403', async () => {
        vi.mocked(useAuth).mockReturnValue(sesion(MEDICO));
        render(app('/paciente/perfil'));

        expect(await screen.findByRole('heading', { name: '403' })).toBeInTheDocument();
        expect(screen.queryByText('Perfil del paciente')).not.toBeInTheDocument();
    });

    // Los pedidos de cancelación de los médicos los responde el administrador (docs/adr/0021).
    it('el administrador abre los pedidos de cancelación en /admin/cancelaciones, y un médico no', async () => {
        vi.mocked(useAuth).mockReturnValue(sesion(cuenta('ADMINISTRADOR')));
        const { unmount } = render(app('/admin/cancelaciones'));
        expect(await screen.findByText('Pedidos de cancelación')).toBeInTheDocument();
        unmount();

        vi.mocked(useAuth).mockReturnValue(sesion(MEDICO));
        render(app('/admin/cancelaciones'));
        expect(await screen.findByRole('heading', { name: '403' })).toBeInTheDocument();
        expect(screen.queryByText('Pedidos de cancelación')).not.toBeInTheDocument();
    });

    // Editar un médico (docs/adr/0022) es del administrador.
    it('el administrador edita a un médico en /admin/medicos/{id}, y un médico no', async () => {
        vi.mocked(useAuth).mockReturnValue(sesion(cuenta('ADMINISTRADOR')));
        const { unmount } = render(app('/admin/medicos/5'));
        expect(await screen.findByText('Editar médico')).toBeInTheDocument();
        unmount();

        vi.mocked(useAuth).mockReturnValue(sesion(MEDICO));
        render(app('/admin/medicos/5'));
        expect(await screen.findByRole('heading', { name: '403' })).toBeInTheDocument();
        expect(screen.queryByText('Editar médico')).not.toBeInTheDocument();
    });

    it('activar la cuenta sigue abierto con sesión: al terminar, inicia sesión y muestra el correo', () => {
        vi.mocked(useAuth).mockReturnValue(sesion(MEDICO));
        render(app('/activar-cuenta'));

        expect(screen.getByRole('heading', { name: 'Activa tu cuenta web' })).toBeInTheDocument();
    });
});
