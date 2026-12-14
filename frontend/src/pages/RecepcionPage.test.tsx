import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import RecepcionPage from '@/pages/RecepcionPage';
import { pacientesApi } from '@/api/pacientesApi';
import type { Page } from '@/types/usuario.types';
import type { PacienteLista } from '@/types/paciente.types';

// El backend es simulado (vi.mock), y también la sesión: el panel muestra el nombre de quien entró.
vi.mock('@/api/pacientesApi', () => ({
    pacientesApi: {
        listar: vi.fn(),
        corregirCorreo: vi.fn(),
        generarCodigoDeActivacion: vi.fn(),
        registrarEnMostrador: vi.fn(),
    },
}));
vi.mock('@/hooks/useAuth', () => ({
    useAuth: () => ({ user: { id: 1, nombreCompleto: 'Recepción', rol: 'RECEPCIONISTA' }, logout: vi.fn() }),
}));

const DE_MOSTRADOR: PacienteLista = {
    id: 1,
    nombre: 'Luis Pérez',
    documento: '20000001',
    email: 'luis@ejemplo.com',
    telefono: '987654321',
    tieneCuentaWeb: false,
};
const DE_LA_WEB: PacienteLista = {
    id: 2,
    nombre: 'Carmen Díaz',
    documento: '41234567',
    email: 'carmen@ejemplo.com',
    telefono: '987654322',
    tieneCuentaWeb: true,
};

// Una dirección de ejemplo, como la devuelve el backend.
const DE_LA_CALLE = {
    calle: 'Av. Arequipa',
    barrio: 'Miraflores',
    ciudad: 'Lima',
    codigo_postal: '15074',
    estado: 'Lima',
};

// Una página de la lista, como la responde GET /pacientes (docs/adr/0023). Si hay más, page.totalPages lo dice.
const pagina = (pacientes: PacienteLista[], totalPages = 1): Page<PacienteLista> => ({
    content: pacientes,
    page: { size: 10, number: 0, totalElements: pacientes.length, totalPages },
});

// Una respuesta que llega cuando la prueba quiere: para ver qué pasa si una búsqueda vieja responde tarde.
const respuestaPendiente = () => {
    let responder: (page: Page<PacienteLista>) => void = () => {};
    const promesa = new Promise<Page<PacienteLista>>((resolve) => {
        responder = resolve;
    });
    return { promesa, responder: (page: Page<PacienteLista>) => responder(page) };
};

const cajaDeBusqueda = () => screen.getByRole('searchbox', { name: 'Buscar por nombre o DNI' });

// La fila de la tabla de un paciente. La tabla y las tarjetas del celular están las dos en la página (jsdom no
// aplica los estilos de Tailwind que esconden una u otra), así que se busca dentro de la tabla.
const filaDe = async (nombre: string) => {
    const tabla = await screen.findByRole('table');
    return within(tabla).getByText(nombre).closest('tr') as HTMLTableRowElement;
};

const dibujar = () =>
    render(
        <MemoryRouter>
            <RecepcionPage />
        </MemoryRouter>
    );

describe('RecepcionPage', () => {
    beforeEach(() => {
        vi.mocked(pacientesApi.listar).mockReset().mockResolvedValue(pagina([DE_MOSTRADOR, DE_LA_WEB]));
        vi.mocked(pacientesApi.corregirCorreo).mockReset();
    });

    it('a quien ya tiene cuenta web no le ofrece el código ni corregir su correo', async () => {
        dibujar();
        const fila = await filaDe('Carmen Díaz');

        expect(within(fila).getByText('Tiene cuenta web')).toBeInTheDocument();
        expect(within(fila).queryByRole('button', { name: 'Código web' })).not.toBeInTheDocument();
        expect(within(fila).queryByRole('button', { name: /Corregir/ })).not.toBeInTheDocument();
    });

    it('a quien no tiene cuenta le ofrece el código web y corregir su correo', async () => {
        dibujar();
        const fila = await filaDe('Luis Pérez');

        expect(within(fila).getByRole('button', { name: 'Código web' })).toBeInTheDocument();
        expect(within(fila).getByRole('button', { name: 'Corregir el correo de Luis Pérez' })).toBeInTheDocument();
        expect(within(fila).queryByText('Tiene cuenta web')).not.toBeInTheDocument();
    });

    it('con el correo corregido, vuelve a pedir la página de la lista', async () => {
        vi.mocked(pacientesApi.corregirCorreo).mockResolvedValue({
            ...DE_MOSTRADOR,
            email: 'luis.perez@ejemplo.com',
            documento: '20000001',
            fechaNacimiento: '1990-03-12',
            direccion: {
                calle: 'Av. Arequipa',
                barrio: 'Miraflores',
                ciudad: 'Lima',
                codigo_postal: '15074',
                estado: 'Lima',
            },
        });
        const usuario = userEvent.setup();
        dibujar();
        const fila = await filaDe('Luis Pérez');

        await usuario.click(within(fila).getByRole('button', { name: 'Corregir el correo de Luis Pérez' }));
        const ventana = screen.getByRole('dialog', { name: 'Correo de Luis Pérez' });
        const campo = within(ventana).getByPlaceholderText('Correo');
        await usuario.clear(campo);
        await usuario.type(campo, 'luis.perez@ejemplo.com');
        await usuario.click(within(ventana).getByRole('button', { name: 'Guardar' }));

        await waitFor(() => expect(pacientesApi.listar).toHaveBeenCalledTimes(2));
        expect(pacientesApi.corregirCorreo).toHaveBeenCalledWith(1, 'luis.perez@ejemplo.com');
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // ----- La búsqueda (docs/adr/0018) -----

    it('la lista muestra el DNI de cada paciente', async () => {
        dibujar();
        const fila = await filaDe('Luis Pérez');

        expect(within(fila).getByText('DNI 20000001')).toBeInTheDocument();
        expect(screen.getByText('2 en total')).toBeInTheDocument();
    });

    it('busca cuando se deja de escribir: una sola vez, desde la primera página', async () => {
        const usuario = userEvent.setup();
        dibujar();
        await filaDe('Luis Pérez');
        vi.mocked(pacientesApi.listar).mockResolvedValue(pagina([DE_MOSTRADOR]));

        await usuario.type(cajaDeBusqueda(), 'pere');

        await waitFor(() => expect(pacientesApi.listar).toHaveBeenLastCalledWith(0, 'pere'));
        // La primera vez fue al abrir la página; la segunda, la búsqueda: no una por letra.
        expect(pacientesApi.listar).toHaveBeenCalledTimes(2);
        expect(await screen.findByText('1 encontrado')).toBeInTheDocument();
    });

    it('si ningún paciente coincide, lo dice', async () => {
        const usuario = userEvent.setup();
        dibujar();
        await filaDe('Luis Pérez');
        vi.mocked(pacientesApi.listar).mockResolvedValue(pagina([]));

        await usuario.type(cajaDeBusqueda(), 'zzz');

        expect(await screen.findByText('Ningún paciente coincide con «zzz».')).toBeInTheDocument();
        expect(screen.queryByRole('table')).not.toBeInTheDocument();
    });

    it('la página siguiente sigue con la misma búsqueda', async () => {
        const usuario = userEvent.setup();
        dibujar();
        await filaDe('Luis Pérez');
        vi.mocked(pacientesApi.listar).mockResolvedValue(pagina([DE_MOSTRADOR], 2));

        await usuario.type(cajaDeBusqueda(), 'pere');
        await waitFor(() => expect(pacientesApi.listar).toHaveBeenLastCalledWith(0, 'pere'));
        // Los números salen de page, como los manda el backend (docs/adr/0023).
        expect(await screen.findByText('Página 1 de 2')).toBeInTheDocument();
        await usuario.click(screen.getByRole('button', { name: 'Siguiente' }));

        await waitFor(() => expect(pacientesApi.listar).toHaveBeenLastCalledWith(1, 'pere'));
    });

    it('si una búsqueda vieja responde tarde, no pisa a la nueva', async () => {
        const usuario = userEvent.setup();
        dibujar();
        await filaDe('Luis Pérez');
        const vieja = respuestaPendiente();
        vi.mocked(pacientesApi.listar)
            .mockReturnValueOnce(vieja.promesa)
            .mockResolvedValueOnce(pagina([DE_LA_WEB]));

        await usuario.type(cajaDeBusqueda(), 'Car');
        await waitFor(() => expect(pacientesApi.listar).toHaveBeenLastCalledWith(0, 'Car'));
        await usuario.type(cajaDeBusqueda(), 'men');
        await waitFor(() => expect(pacientesApi.listar).toHaveBeenLastCalledWith(0, 'Carmen'));
        await screen.findByText('1 encontrado');
        // act espera a que React procese la respuesta vieja antes de mirar la lista.
        await act(async () => vieja.responder(pagina([DE_MOSTRADOR, DE_LA_WEB])));

        // La respuesta de «Car» llegó al final, pero la lista sigue siendo la de «Carmen».
        const tabla = screen.getByRole('table');
        expect(within(tabla).queryByText('Luis Pérez')).not.toBeInTheDocument();
        expect(within(tabla).getByText('Carmen Díaz')).toBeInTheDocument();
        expect(screen.getByText('1 encontrado')).toBeInTheDocument();
    });

    // ----- El alta por mostrador pide la fecha de nacimiento (docs/adr/0019) -----

    describe('el alta por mostrador', () => {
        // El reloj de estas pruebas marca el jueves 10 de diciembre de 2026 a las 9:00, en la hora local. Solo cambia
        // la fecha: los temporizadores, como la espera de la búsqueda, siguen siendo los de verdad.
        beforeEach(() => {
            vi.useFakeTimers({ toFake: ['Date'] });
            vi.setSystemTime(new Date(2026, 11, 10, 9, 0));
            vi.mocked(pacientesApi.registrarEnMostrador).mockReset();
        });

        afterEach(() => {
            vi.useRealTimers();
        });

        // Llena el alta con datos válidos y esa fecha de nacimiento ('' la deja vacía), y la envía.
        const registrar = async (fechaNacimiento: string) => {
            const usuario = userEvent.setup();
            const escribir = (nombre: string, texto: string) =>
                usuario.type(screen.getByPlaceholderText(nombre), texto);
            await escribir('Nombre completo', 'Ana Núñez');
            await escribir('DNI', '42345678');
            if (fechaNacimiento) await usuario.type(screen.getByLabelText('Fecha de nacimiento'), fechaNacimiento);
            await escribir('Teléfono', '987654323');
            await escribir('Correo electrónico', 'ana@ejemplo.com');
            await escribir('Calle / Av.', 'Av. Arequipa');
            await escribir('Barrio / Distrito', 'Miraflores');
            await escribir('Ciudad', 'Lima');
            await escribir('Código postal', '15074');
            await escribir('Departamento', 'Lima');
            await usuario.click(screen.getByRole('button', { name: 'Registrar paciente' }));
        };

        it('pide la fecha con su nombre arriba, entre 1900 y hoy', async () => {
            dibujar();
            await filaDe('Luis Pérez');

            const campo = screen.getByLabelText('Fecha de nacimiento');
            expect(campo).toHaveAttribute('type', 'date');
            expect(campo).toHaveAttribute('min', '1900-01-01');
            expect(campo).toHaveAttribute('max', '2026-12-10');
        });

        it('la envía con los demás datos', async () => {
            vi.mocked(pacientesApi.registrarEnMostrador).mockResolvedValue({
                id: 3,
                nombre: 'Ana Núñez',
                email: 'ana@ejemplo.com',
                telefono: '987654323',
                documento: '42345678',
                fechaNacimiento: '1990-03-12',
                direccion: DE_LA_CALLE,
            });
            dibujar();
            await filaDe('Luis Pérez');

            await registrar('1990-03-12');

            expect(await screen.findByText('Paciente Ana Núñez registrado')).toBeInTheDocument();
            expect(pacientesApi.registrarEnMostrador).toHaveBeenCalledWith(
                expect.objectContaining({ documento: '42345678', fechaNacimiento: '1990-03-12' })
            );
        });

        it('sin la fecha no hay alta, y lo dice', async () => {
            dibujar();
            await filaDe('Luis Pérez');

            await registrar('');

            expect(await screen.findByText('La fecha de nacimiento es obligatoria')).toBeInTheDocument();
            expect(pacientesApi.registrarEnMostrador).not.toHaveBeenCalled();
        });
    });
});
