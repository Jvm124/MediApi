import { AxiosError, AxiosHeaders } from 'axios';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PacientePerfilPage from '@/pages/PacientePerfilPage';
import { pacientesApi } from '@/api/pacientesApi';
import { useAuth } from '@/hooks/useAuth';
import { cuenta, sesion } from '@/test/sesion';
import type { PacienteDetalle } from '@/types/paciente.types';

// El backend es simulado (vi.mock), y también la sesión.
vi.mock('@/api/pacientesApi', () => ({
    pacientesApi: { miPerfil: vi.fn(), actualizarPerfil: vi.fn(), completarFechaDeNacimiento: vi.fn() },
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: vi.fn() }));

const FICHA: PacienteDetalle = {
    id: 7,
    nombre: 'Luis Paredes',
    email: 'luis.paredes@ejemplo.com',
    telefono: '987654321',
    documento: '41234567',
    fechaNacimiento: '1990-03-12',
    direccion: {
        calle: 'Av. Arequipa',
        numero: '1200',
        complemento: '',
        barrio: 'Miraflores',
        ciudad: 'Lima',
        codigo_postal: '15074',
        estado: 'Lima',
    },
};
const DE_BAJA = 'El paciente está suspendido o dado de baja';

// Un error del backend con su mensaje en detail, como lo manda TratadorDeErrores.
const errorDelBackend = (detail: string) =>
    new AxiosError('Request failed', 'ERR_BAD_REQUEST', undefined, undefined, {
        status: 400,
        statusText: '',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: { detail },
    });

const dibujar = () => {
    vi.mocked(useAuth).mockReturnValue(sesion(cuenta('PACIENTE', 'Luis Paredes', 'luis.paredes@ejemplo.com')));
    render(
        <MemoryRouter>
            <PacientePerfilPage />
        </MemoryRouter>
    );
};

describe('PacientePerfilPage', () => {
    // Las llamadas al backend simulado se cuentan en cada prueba desde cero.
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('muestra para leer el nombre, el DNI, el correo y la fecha de nacimiento; lo demás se corrige', async () => {
        vi.mocked(pacientesApi.miPerfil).mockResolvedValue(FICHA);
        dibujar();

        // Cada dato de la ficha, debajo de su título.
        expect(await screen.findByText('Nombre')).toBeInTheDocument();
        expect(screen.getByText('Nombre').nextElementSibling).toHaveTextContent('Luis Paredes');
        expect(screen.getByText('DNI').nextElementSibling).toHaveTextContent('41234567');
        expect(screen.getByText('Correo').nextElementSibling).toHaveTextContent('luis.paredes@ejemplo.com');
        // La fecha, escrita para leer. Como ya la tiene, no se le pide.
        expect(screen.getByText('Fecha de nacimiento').nextElementSibling).toHaveTextContent('12 de marzo de 1990');
        expect(screen.queryByRole('heading', { name: 'Falta tu fecha de nacimiento' })).not.toBeInTheDocument();
        // Ninguno de los tres primeros está en un campo: no se pueden escribir.
        expect(screen.queryByDisplayValue('Luis Paredes')).not.toBeInTheDocument();
        expect(screen.queryByDisplayValue('41234567')).not.toBeInTheDocument();
        expect(screen.queryByDisplayValue('luis.paredes@ejemplo.com')).not.toBeInTheDocument();
        // El teléfono y la dirección sí, ya con los datos de la ficha, y cada campo con su nombre arriba: con los
        // datos cargados no se ve el placeholder, y hay dos «Lima», la ciudad y el departamento.
        expect(screen.getByLabelText('Teléfono')).toHaveValue('987654321');
        expect(screen.getByLabelText('Barrio / Distrito')).toHaveValue('Miraflores');
        expect(screen.getByLabelText('Código postal')).toHaveValue('15074');
        expect(screen.getByLabelText('Ciudad')).toHaveValue('Lima');
        expect(screen.getByLabelText('Departamento')).toHaveValue('Lima');
        expect(screen.getByRole('link', { name: 'Mi perfil' })).toHaveAttribute('href', '/paciente/perfil');
    });

    it('avisa si el teléfono está mal escrito, y no envía nada', async () => {
        vi.mocked(pacientesApi.miPerfil).mockResolvedValue(FICHA);
        const usuario = userEvent.setup();
        dibujar();

        const telefono = await screen.findByLabelText('Teléfono');
        await usuario.clear(telefono);
        await usuario.type(telefono, '87654321');
        await usuario.click(screen.getByRole('button', { name: 'Guardar cambios' }));

        expect(await screen.findByText('Debe empezar con 9 y tener 9 dígitos')).toBeInTheDocument();
        // El aviso va unido al campo: el lector de pantalla lo lee al entrar en él.
        expect(telefono).toHaveAccessibleDescription('Debe empezar con 9 y tener 9 dígitos');
        expect(telefono).toHaveAttribute('aria-invalid', 'true');
        expect(pacientesApi.actualizarPerfil).not.toHaveBeenCalled();
    });

    it('guarda el teléfono y la dirección, y avisa que se guardaron', async () => {
        vi.mocked(pacientesApi.miPerfil).mockResolvedValue(FICHA);
        vi.mocked(pacientesApi.actualizarPerfil).mockResolvedValue({ ...FICHA, telefono: '912345678' });
        const usuario = userEvent.setup();
        dibujar();

        const telefono = await screen.findByLabelText('Teléfono');
        await usuario.clear(telefono);
        await usuario.type(telefono, '912345678');
        await usuario.click(screen.getByRole('button', { name: 'Guardar cambios' }));

        expect(await screen.findByText('Tus datos se guardaron')).toBeInTheDocument();
        expect(screen.getByRole('status')).toHaveTextContent('Tus datos se guardaron');
        // Va lo que el paciente puede corregir, y nada más: ni el nombre ni el DNI.
        expect(pacientesApi.actualizarPerfil).toHaveBeenCalledWith({
            telefono: '912345678',
            direccion: FICHA.direccion,
        });
    });

    // La tabla (V2) deja guardar el número y el complemento en null, y el backend los manda así.
    it('una ficha sin número ni complemento se guarda igual: van como texto vacío', async () => {
        const sinNumero = { ...FICHA, direccion: { ...FICHA.direccion, numero: null, complemento: null } };
        vi.mocked(pacientesApi.miPerfil).mockResolvedValue(sinNumero);
        vi.mocked(pacientesApi.actualizarPerfil).mockResolvedValue(FICHA);
        const usuario = userEvent.setup();
        dibujar();

        await usuario.click(await screen.findByRole('button', { name: 'Guardar cambios' }));

        expect(await screen.findByText('Tus datos se guardaron')).toBeInTheDocument();
        expect(pacientesApi.actualizarPerfil).toHaveBeenCalledWith({
            telefono: '987654321',
            direccion: { ...FICHA.direccion, numero: '', complemento: '' },
        });
    });

    it('si el backend no guarda los cambios, muestra su mensaje', async () => {
        vi.mocked(pacientesApi.miPerfil).mockResolvedValue(FICHA);
        vi.mocked(pacientesApi.actualizarPerfil).mockRejectedValue(errorDelBackend(DE_BAJA));
        const usuario = userEvent.setup();
        dibujar();

        await usuario.click(await screen.findByRole('button', { name: 'Guardar cambios' }));

        expect(await screen.findByRole('alert')).toHaveTextContent(DE_BAJA);
        expect(screen.queryByText('Tus datos se guardaron')).not.toBeInTheDocument();
    });

    it('si no puede cargar la ficha, lo dice y no muestra el formulario', async () => {
        vi.mocked(pacientesApi.miPerfil).mockRejectedValue(errorDelBackend(DE_BAJA));
        dibujar();

        expect(await screen.findByRole('alert')).toHaveTextContent(DE_BAJA);
        expect(screen.queryByRole('button', { name: 'Guardar cambios' })).not.toBeInTheDocument();
    });

    // ----- Quien se registró antes de que se pidiera la fecha de nacimiento la completa una vez (docs/adr/0019) -----

    describe('sin fecha de nacimiento', () => {
        const SIN_FECHA: PacienteDetalle = { ...FICHA, fechaNacimiento: null };

        // El reloj de estas pruebas marca el jueves 10 de diciembre de 2026 a las 9:00, en la hora local.
        beforeEach(() => {
            vi.useFakeTimers({ toFake: ['Date'] });
            vi.setSystemTime(new Date(2026, 11, 10, 9, 0));
            vi.mocked(pacientesApi.miPerfil).mockResolvedValue(SIN_FECHA);
        });

        afterEach(() => {
            vi.useRealTimers();
        });

        // Escribe la fecha en el calendario y la guarda.
        const guardarFecha = async (fecha: string) => {
            const usuario = userEvent.setup();
            await usuario.type(await screen.findByLabelText('Fecha de nacimiento'), fecha);
            await usuario.click(screen.getByRole('button', { name: 'Guardar fecha' }));
        };

        it('la completa una vez, y queda para leer como los demás datos', async () => {
            vi.mocked(pacientesApi.completarFechaDeNacimiento).mockResolvedValue({
                ...FICHA,
                fechaNacimiento: '1985-07-28',
            });
            dibujar();
            expect(await screen.findByRole('heading', { name: 'Falta tu fecha de nacimiento' })).toBeInTheDocument();

            await guardarFecha('1985-07-28');

            expect(pacientesApi.completarFechaDeNacimiento).toHaveBeenCalledWith('1985-07-28');
            expect(await screen.findByText('Tu fecha de nacimiento se guardó')).toBeInTheDocument();
            expect(screen.getByText('Fecha de nacimiento').nextElementSibling).toHaveTextContent('28 de julio de 1985');
            expect(screen.queryByRole('heading', { name: 'Falta tu fecha de nacimiento' })).not.toBeInTheDocument();
        });

        it('una fecha futura no se envía, y lo dice', async () => {
            dibujar();

            await guardarFecha('2026-12-11');

            expect(await screen.findByText('No puede ser una fecha futura')).toBeInTheDocument();
            expect(pacientesApi.completarFechaDeNacimiento).not.toHaveBeenCalled();
        });

        it('si el backend no la acepta, muestra su mensaje', async () => {
            vi.mocked(pacientesApi.completarFechaDeNacimiento).mockRejectedValue(
                errorDelBackend('Tu fecha de nacimiento ya está registrada')
            );
            dibujar();

            await guardarFecha('1985-07-28');

            expect(await screen.findByRole('alert')).toHaveTextContent('Tu fecha de nacimiento ya está registrada');
        });
    });
});
