import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AxiosError, AxiosHeaders } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AdminCancelacionesPage from '@/pages/AdminCancelacionesPage';
import { cancelacionesApi } from '@/api/cancelacionesApi';
import { useAuth } from '@/hooks/useAuth';
import { useHoraActual } from '@/hooks/useHoraActual';
import { cuenta, sesion } from '@/test/sesion';
import type { SolicitudDeCancelacion } from '@/types/cancelacion.types';
import type { Page } from '@/types/usuario.types';

// El backend es simulado (vi.mock), y también la sesión y el reloj del navegador.
vi.mock('@/api/cancelacionesApi', () => ({
    cancelacionesApi: { pendientes: vi.fn(), respondidas: vi.fn(), aprobar: vi.fn(), rechazar: vi.fn() },
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: vi.fn() }));
vi.mock('@/hooks/useHoraActual', () => ({ useHoraActual: vi.fn() }));

const RESPUESTA = 'No hay otro cardiólogo ese día';

// Un pedido de la Dra. Ana Torres para la consulta de Luis Pérez del martes 15 de diciembre de 2026 a las 10:00,
// pedido el jueves 10 a las 9:00 y todavía sin respuesta.
const pedido = (id: number, cambios: Partial<SolicitudDeCancelacion> = {}): SolicitudDeCancelacion => ({
    id,
    idConsulta: 100 + id,
    fechaConsulta: '2026-12-15T10:00:00',
    estadoConsulta: 'PROGRAMADA',
    medicoNombre: 'Ana Torres',
    especialidad: 'CARDIOLOGIA',
    pacienteNombre: 'Luis Pérez',
    pacienteTelefono: '987654321',
    motivo: 'Tengo una cirugía de emergencia',
    estado: 'PENDIENTE',
    pedidaEn: '2026-12-10T09:00:00',
    respondidaPor: null,
    respondidaEn: null,
    respuesta: null,
    ...cambios,
});

const respondido = (id: number, cambios: Partial<SolicitudDeCancelacion>) =>
    pedido(id, { respondidaPor: 'admin@ejemplo.com', respondidaEn: '2026-12-10T09:30:00', ...cambios });

const pagina = (content: SolicitudDeCancelacion[], number = 0, totalPages = 1): Page<SolicitudDeCancelacion> => ({
    content,
    page: { size: 10, number, totalElements: content.length, totalPages },
});

// Por omisión, el jueves 10 de diciembre de 2026 a las 11:00, con la hora de Lima (vite.config.ts).
const preparar = (pendientes: SolicitudDeCancelacion[], respondidos = pagina([]), ahora = '2026-12-10T11:00:00') => {
    vi.mocked(useHoraActual).mockReturnValue(new Date(ahora).getTime());
    vi.mocked(cancelacionesApi.pendientes).mockResolvedValue(pendientes);
    vi.mocked(cancelacionesApi.respondidas).mockResolvedValue(respondidos);
    vi.mocked(useAuth).mockReturnValue(sesion(cuenta('ADMINISTRADOR')));
};

const pintar = () =>
    render(
        <MemoryRouter>
            <AdminCancelacionesPage />
        </MemoryRouter>
    );

const dibujar = (...datos: Parameters<typeof preparar>) => {
    preparar(...datos);
    pintar();
};

// Un 400 del backend, con su mensaje en detail, como lo manda TratadorDeErrores.
const rechazo = (detail: string) =>
    new AxiosError('Request failed', 'ERR_BAD_REQUEST', undefined, undefined, {
        status: 400,
        statusText: '',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: { detail },
    });

const porResponder = () => screen.findByRole('list', { name: 'Por responder' });

// Los médicos no cancelan: piden la cancelación, y la aprueba o la rechaza el administrador (docs/adr/0021).
describe('AdminCancelacionesPage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('muestra cada pedido por responder: el médico, la consulta y el motivo', async () => {
        dibujar([pedido(5)]);

        const lista = await porResponder();
        expect(within(lista).getByRole('heading', { level: 3 })).toHaveTextContent('Ana Torres · Cardiología');
        // La hora termina en «a. m.», con espacios que cambian según la versión de Intl: se compara hasta los minutos.
        expect(within(lista).getByText(/^Consulta con Luis Pérez: 15 de diciembre de 2026 · 10:00/))
            .toBeInTheDocument();
        expect(within(lista).getByText(/^Pedido el 10 de diciembre de 2026, a las 9:00/)).toBeInTheDocument();
        expect(within(lista).getByText('Tengo una cirugía de emergencia')).toBeInTheDocument();
        expect(within(lista).getByRole('button', { name: 'Aprobar' })).toBeEnabled();
        // El menú del administrador lleva a esta página.
        expect(screen.getByRole('link', { name: 'Cancelaciones' })).toHaveAttribute('href', '/admin/cancelaciones');
    });

    it('sin pedidos, lo dice', async () => {
        dibujar([]);

        expect(await screen.findByText('No hay pedidos por responder.')).toBeInTheDocument();
        expect(await screen.findByText('Todavía no se respondió ningún pedido.')).toBeInTheDocument();
    });

    it('si no se pueden cargar, lo dice', async () => {
        preparar([]);
        vi.mocked(cancelacionesApi.pendientes).mockRejectedValue(new Error('sin conexión'));
        vi.mocked(cancelacionesApi.respondidas).mockRejectedValue(new Error('sin conexión'));
        pintar();

        expect(await screen.findByText('No se pudieron cargar los pedidos')).toBeInTheDocument();
        expect(await screen.findByText('No se pudieron cargar los pedidos respondidos')).toBeInTheDocument();
    });

    it('«Aprobar» primero pregunta, y «No» no cambia nada', async () => {
        const usuario = userEvent.setup();
        dibujar([pedido(5)]);

        await usuario.click(await screen.findByRole('button', { name: 'Aprobar' }));

        expect(screen.getByText('¿Aprobar la cancelación?')).toBeInTheDocument();
        // El foco empieza en la respuesta que no cambia nada.
        expect(screen.getByRole('button', { name: 'No' })).toHaveFocus();

        await usuario.click(screen.getByRole('button', { name: 'No' }));

        expect(screen.queryByText('¿Aprobar la cancelación?')).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Aprobar' })).toHaveFocus();
        expect(cancelacionesApi.aprobar).not.toHaveBeenCalled();
    });

    it('al aprobar, el pedido pasa a respondidos, y el aviso dice a quién llamar', async () => {
        const aprobado = respondido(5, { estado: 'APROBADA', estadoConsulta: 'CANCELADA' });
        vi.mocked(cancelacionesApi.aprobar).mockResolvedValue(aprobado);
        const usuario = userEvent.setup();
        dibujar([pedido(5), pedido(6, { pacienteNombre: 'Sofía Ramos' })]);

        const lista = await porResponder();
        vi.mocked(cancelacionesApi.respondidas).mockResolvedValue(pagina([aprobado]));
        await usuario.click(within(lista).getAllByRole('button', { name: 'Aprobar' })[0]);
        await usuario.click(screen.getByRole('button', { name: 'Sí, cancelar la consulta' }));

        expect(cancelacionesApi.aprobar).toHaveBeenCalledWith(5);
        // MediApi no envía correos: alguien de la clínica tiene que llamar al paciente.
        expect(await screen.findByRole('status')).toHaveTextContent(
            'Se canceló la consulta de Luis Pérez del 15 de diciembre de 2026. Avísale por teléfono: 987654321.'
        );
        expect(within(lista).getAllByRole('heading', { level: 3 })).toHaveLength(1);
        expect(within(lista).getByText(/^Consulta con Sofía Ramos/)).toBeInTheDocument();
        // «Respondidos» vuelve a la primera página, donde el aprobado queda primero.
        const respondidos = await screen.findByRole('list', { name: 'Respondidos' });
        expect(within(respondidos).getByText('Aprobado')).toBeInTheDocument();
        expect(cancelacionesApi.respondidas).toHaveBeenCalledTimes(2);
        expect(cancelacionesApi.respondidas).toHaveBeenLastCalledWith(0);
    });

    it('si el backend no deja aprobar, su mensaje sale en el pedido, que se queda', async () => {
        const mensaje = 'Ya pasó la hora de la consulta: ya no se puede cancelar';
        vi.mocked(cancelacionesApi.aprobar).mockRejectedValue(rechazo(mensaje));
        const usuario = userEvent.setup();
        dibujar([pedido(5)]);

        await usuario.click(await screen.findByRole('button', { name: 'Aprobar' }));
        await usuario.click(screen.getByRole('button', { name: 'Sí, cancelar la consulta' }));

        expect(await screen.findByRole('alert')).toHaveTextContent(mensaje);
        expect(screen.getByRole('button', { name: 'Sí, cancelar la consulta' })).toBeEnabled();
        expect(within(await porResponder()).getByRole('heading', { level: 3 })).toBeInTheDocument();
    });

    it('para rechazar hay que escribir por qué, y el aviso dice que el médico lo verá', async () => {
        vi.mocked(cancelacionesApi.rechazar).mockResolvedValue(
            respondido(5, { estado: 'RECHAZADA', respuesta: RESPUESTA })
        );
        const usuario = userEvent.setup();
        dibujar([pedido(5)]);

        await usuario.click(await screen.findByRole('button', { name: 'Rechazar' }));
        const campo = screen.getByRole('textbox', { name: '¿Por qué no se aprueba?' });
        expect(campo).toHaveFocus();
        expect(campo).toHaveAccessibleDescription('Lo verá Ana Torres en su agenda.');
        // Lo que cabe en la base (V12).
        expect(campo).toHaveAttribute('maxlength', '500');

        await usuario.type(campo, '   ');
        await usuario.click(screen.getByRole('button', { name: 'Rechazar el pedido' }));

        expect(screen.getByText('Escribe por qué no se aprueba')).toBeInTheDocument();
        expect(campo).toHaveAttribute('aria-invalid', 'true');
        expect(cancelacionesApi.rechazar).not.toHaveBeenCalled();

        await usuario.type(campo, `${RESPUESTA}  `);
        await usuario.click(screen.getByRole('button', { name: 'Rechazar el pedido' }));

        expect(cancelacionesApi.rechazar).toHaveBeenCalledWith(5, RESPUESTA);
        expect(await screen.findByRole('status')).toHaveTextContent(
            'Se rechazó el pedido de Ana Torres. Lo verá en su agenda.'
        );
        expect(await screen.findByText('No hay pedidos por responder.')).toBeInTheDocument();
    });

    it('«Volver» cierra el rechazo sin enviar nada', async () => {
        const usuario = userEvent.setup();
        dibujar([pedido(5)]);

        await usuario.click(await screen.findByRole('button', { name: 'Rechazar' }));
        await usuario.click(screen.getByRole('button', { name: 'Volver' }));

        expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Rechazar' })).toHaveFocus();
        expect(cancelacionesApi.rechazar).not.toHaveBeenCalled();
    });

    // El pedido ya no sirve: se rechaza para cerrarlo, y queda en el registro.
    it.each<[string, Partial<SolicitudDeCancelacion>, string, string]>([
        [
            'el paciente ya la canceló',
            { estadoConsulta: 'CANCELADA' },
            '2026-12-10T11:00:00',
            'La consulta ya se canceló: ya no hace falta cancelarla. Recházalo para cerrar el pedido.',
        ],
        [
            'ya es la hora de la consulta',
            {},
            '2026-12-15T10:00:00',
            'Ya pasó la hora de la consulta: ya no se puede cancelar. Recházalo para cerrar el pedido.',
        ],
    ])('si %s, lo dice y solo deja rechazar', async (_caso, cambios, ahora, nota) => {
        dibujar([pedido(5, cambios)], pagina([]), ahora);

        expect(await screen.findByText(nota)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Aprobar' })).toBeDisabled();
        expect(screen.getByRole('button', { name: 'Rechazar' })).toBeEnabled();
    });

    it('cada respondido dice cómo terminó, quién respondió, cuándo y por qué, y van por páginas', async () => {
        const usuario = userEvent.setup();
        dibujar([], pagina([respondido(7, { estado: 'RECHAZADA', respuesta: RESPUESTA })], 0, 2));

        const respondidos = await screen.findByRole('list', { name: 'Respondidos' });
        expect(within(respondidos).getByText('Rechazado')).toBeInTheDocument();
        expect(within(respondidos).getByText(/^Consulta con Luis Pérez \(987654321\)/)).toBeInTheDocument();
        expect(within(respondidos).getByText('Tengo una cirugía de emergencia')).toBeInTheDocument();
        expect(within(respondidos).getByText(RESPUESTA)).toBeInTheDocument();
        expect(within(respondidos).getByText(/^Pedido el 10 de diciembre de 2026, a las 9:00/)).toBeInTheDocument();
        expect(
            within(respondidos).getByText(/^Respondido por admin@ejemplo\.com el 10 de diciembre de 2026, a las 9:30/)
        ).toBeInTheDocument();
        // Los números salen de page, como los manda el backend (docs/adr/0023).
        expect(screen.getByText('Página 1 de 2')).toBeInTheDocument();

        vi.mocked(cancelacionesApi.respondidas).mockResolvedValue(
            pagina([respondido(8, { estado: 'APROBADA', estadoConsulta: 'CANCELADA' })], 1, 2)
        );
        await usuario.click(screen.getByRole('button', { name: 'Siguiente' }));

        expect(cancelacionesApi.respondidas).toHaveBeenLastCalledWith(1);
        expect(await within(respondidos).findByText('Aprobado')).toBeInTheDocument();
        expect(screen.getByText('Página 2 de 2')).toBeInTheDocument();
    });
});
