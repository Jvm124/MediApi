import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MedicoPerfilPage from '@/pages/MedicoPerfilPage';
import { medicosApi } from '@/api/medicosApi';
import { useAuth } from '@/hooks/useAuth';
import { cuenta, sesion } from '@/test/sesion';
import type { MedicoDetalle } from '@/types/medico.types';

// El backend es simulado (vi.mock), y también la sesión.
vi.mock('@/api/medicosApi', () => ({ medicosApi: { miPerfil: vi.fn(), actualizarPerfil: vi.fn() } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: vi.fn() }));

const PERFIL: MedicoDetalle = {
    id: 3,
    nombre: 'Ana Torres',
    email: 'ana.torres@ejemplo.com',
    telefono: '912345678',
    documento: '42345678',
    especialidad: 'CARDIOLOGIA',
    direccion: {
        calle: 'Av. Brasil',
        numero: '450',
        complemento: 'Consultorio 3',
        barrio: 'Jesús María',
        ciudad: 'Lima',
        codigo_postal: '15072',
        estado: 'Lima',
    },
};

const dibujar = () => {
    vi.mocked(useAuth).mockReturnValue(sesion(cuenta('MEDICO', 'Ana Torres', 'ana.torres@ejemplo.com')));
    render(
        <MemoryRouter>
            <MedicoPerfilPage />
        </MemoryRouter>
    );
    return userEvent.setup();
};

describe('MedicoPerfilPage', () => {
    // Las llamadas al backend simulado se cuentan en cada prueba desde cero.
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('muestra su nombre, su especialidad, su DNI y su correo solo para leer', async () => {
        vi.mocked(medicosApi.miPerfil).mockResolvedValue(PERFIL);
        dibujar();

        expect(await screen.findByText('Nombre')).toBeInTheDocument();
        expect(screen.getByText('Nombre').nextElementSibling).toHaveTextContent('Ana Torres');
        expect(screen.getByText('Especialidad').nextElementSibling).toHaveTextContent('Cardiología');
        expect(screen.getByText('DNI').nextElementSibling).toHaveTextContent('42345678');
        expect(screen.getByText('Correo').nextElementSibling).toHaveTextContent('ana.torres@ejemplo.com');
        expect(screen.queryByDisplayValue('Ana Torres')).not.toBeInTheDocument();
    });

    // Con los datos cargados no se ve ningún placeholder: cada campo lleva su nombre arriba.
    it('el teléfono y la dirección se ven con su nombre, y se distingue la ciudad del departamento', async () => {
        vi.mocked(medicosApi.miPerfil).mockResolvedValue(PERFIL);
        dibujar();

        expect(await screen.findByLabelText('Teléfono')).toHaveValue('912345678');
        expect(screen.getByLabelText('Complemento (opcional)')).toHaveValue('Consultorio 3');
        expect(screen.getByLabelText('Ciudad')).toHaveValue('Lima');
        expect(screen.getByLabelText('Departamento')).toHaveValue('Lima');
    });

    // La tabla (V1) deja el número y el complemento en null, y el backend los manda así. Antes el formulario los
    // recibía tal cual, zod rechazaba el null y el botón no hacía nada.
    it('un perfil sin número ni complemento se guarda igual: van como texto vacío', async () => {
        const sinNumero = { ...PERFIL, direccion: { ...PERFIL.direccion, numero: null, complemento: null } };
        vi.mocked(medicosApi.miPerfil).mockResolvedValue(sinNumero);
        vi.mocked(medicosApi.actualizarPerfil).mockResolvedValue(PERFIL);
        const usuario = dibujar();

        await usuario.click(await screen.findByRole('button', { name: 'Guardar cambios' }));

        expect(await screen.findByText('Tus datos se guardaron')).toBeInTheDocument();
        expect(screen.getByRole('status')).toHaveTextContent('Tus datos se guardaron');
        expect(medicosApi.actualizarPerfil).toHaveBeenCalledWith({
            telefono: '912345678',
            direccion: { ...PERFIL.direccion, numero: '', complemento: '' },
        });
    });

    it('avisa como en el registro si el teléfono está mal escrito, y no envía nada', async () => {
        vi.mocked(medicosApi.miPerfil).mockResolvedValue(PERFIL);
        const usuario = dibujar();

        const telefono = await screen.findByLabelText('Teléfono');
        await usuario.clear(telefono);
        await usuario.type(telefono, '812345678');
        await usuario.click(screen.getByRole('button', { name: 'Guardar cambios' }));

        expect(await screen.findByText('Debe empezar con 9 y tener 9 dígitos')).toBeInTheDocument();
        expect(telefono).toHaveAccessibleDescription('Debe empezar con 9 y tener 9 dígitos');
        expect(medicosApi.actualizarPerfil).not.toHaveBeenCalled();
    });
});
