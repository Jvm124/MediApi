import { useCallback, useEffect, useState } from 'react';
import DashboardLayout from '@/components/dashboard/DashboardLayout';
import { NAV_ADMIN } from '@/components/dashboard/navAdmin';
import PedidoDeCancelacionCard from '@/components/dashboard/PedidoDeCancelacionCard';
import Card from '@/components/ui/Card';
import Paginacion from '@/components/ui/Paginacion';
import Spinner from '@/components/ui/Spinner';
import { cancelacionesApi } from '@/api/cancelacionesApi';
import { useHoraActual } from '@/hooks/useHoraActual';
import { conArticulo, formatFecha } from '@/utils/formatFecha';
import { ESPECIALIDAD_TEXTO } from '@/utils/especialidades';
import { getErrorMessage } from '@/utils/getErrorMessage';
import type { SolicitudDeCancelacion } from '@/types/cancelacion.types';
import type { Page } from '@/types/usuario.types';

// Cómo terminó un pedido ya respondido.
const RESPUESTA: Record<'APROBADA' | 'RECHAZADA', { texto: string; estilo: string }> = {
    APROBADA: { texto: 'Aprobado', estilo: 'bg-green-100 text-green-700' },
    RECHAZADA: { texto: 'Rechazado', estilo: 'bg-gray-100 text-gray-700' },
};

// «el 15 de diciembre de 2026, a las 10:00 a. m.»
const cuando = (iso: string) => {
    const { fecha, hora } = formatFecha(iso);
    return `el ${fecha}, a ${conArticulo(hora)}`;
};

// Lo que dice el aviso verde al responder un pedido. Si se aprobó, con el teléfono del paciente: MediApi no envía
// correos, y alguien de la clínica tiene que avisarle.
const avisoDe = (pedido: SolicitudDeCancelacion) =>
    pedido.estado === 'APROBADA'
        ? `Se canceló la consulta de ${pedido.pacienteNombre} del ${formatFecha(pedido.fechaConsulta).fecha}. ` +
          `Avísale por teléfono: ${pedido.pacienteTelefono}.`
        : `Se rechazó el pedido de ${pedido.medicoNombre}. Lo verá en su agenda.`;

// Un pedido ya respondido, para el registro: quién pidió, por qué, quién respondió, cuándo y, si se rechazó, por qué.
const Respondido = ({ pedido }: { pedido: SolicitudDeCancelacion }) => {
    const consulta = formatFecha(pedido.fechaConsulta);
    const { texto, estilo } = RESPUESTA[pedido.estado === 'APROBADA' ? 'APROBADA' : 'RECHAZADA'];
    return (
        <Card className="p-4">
            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                <div>
                    <h3 className="font-semibold text-gray-900">
                        {pedido.medicoNombre}
                        <span className="font-normal text-gray-500"> · {ESPECIALIDAD_TEXTO[pedido.especialidad]}</span>
                    </h3>
                    <p className="text-sm text-gray-500">
                        Consulta con {pedido.pacienteNombre} ({pedido.pacienteTelefono}): {consulta.fecha} ·{' '}
                        {consulta.hora}
                    </p>
                </div>
                <span className={`text-xs font-semibold px-2.5 py-1 rounded-full whitespace-nowrap ${estilo}`}>
                    {texto}
                </span>
            </div>
            <dl className="mt-3 text-sm grid gap-1">
                <div>
                    <dt className="inline text-gray-500">Motivo: </dt>
                    <dd className="inline whitespace-pre-line">{pedido.motivo}</dd>
                </div>
                {pedido.respuesta && (
                    <div>
                        <dt className="inline text-gray-500">Respuesta: </dt>
                        <dd className="inline whitespace-pre-line">{pedido.respuesta}</dd>
                    </div>
                )}
            </dl>
            {/* Sin punto al final: la hora ya termina en «a. m.» o «p. m.». */}
            <p className="mt-2 text-xs text-gray-500">
                <span className="block">Pedido {cuando(pedido.pedidaEn)}</span>
                <span className="block">
                    Respondido por {pedido.respondidaPor}
                    {pedido.respondidaEn && ` ${cuando(pedido.respondidaEn)}`}
                </span>
            </p>
        </Card>
    );
};

// Los pedidos de cancelación de los médicos (docs/adr/0021). Arriba, los que esperan respuesta, del más antiguo al
// más nuevo; abajo, los ya respondidos, del último al primero, de 10 en 10: el registro de quién autorizó cada
// cancelación.
const AdminCancelacionesPage = () => {
    const [pendientes, setPendientes] = useState<SolicitudDeCancelacion[]>([]);
    const [cargandoPendientes, setCargandoPendientes] = useState(true);
    const [errorPendientes, setErrorPendientes] = useState('');
    const [respondidos, setRespondidos] = useState<Page<SolicitudDeCancelacion> | null>(null);
    const [cargandoRespondidos, setCargandoRespondidos] = useState(true);
    const [errorRespondidos, setErrorRespondidos] = useState('');
    const [aviso, setAviso] = useState('');
    // Cada pedido mira esta hora para saber si ya pasó la de su consulta.
    const ahora = useHoraActual();

    useEffect(() => {
        cancelacionesApi
            .pendientes()
            .then(setPendientes)
            .catch((err) => setErrorPendientes(getErrorMessage(err, 'No se pudieron cargar los pedidos')))
            .finally(() => setCargandoPendientes(false));
    }, []);

    // Como en el panel de médicos, el estado solo cambia en los callbacks, cuando llega la respuesta.
    const cargarRespondidos = useCallback(
        (pagina: number) =>
            cancelacionesApi
                .respondidas(pagina)
                .then((page) => {
                    setRespondidos(page);
                    setErrorRespondidos('');
                })
                .catch((err) =>
                    setErrorRespondidos(getErrorMessage(err, 'No se pudieron cargar los pedidos respondidos'))
                )
                .finally(() => setCargandoRespondidos(false)),
        []
    );

    useEffect(() => {
        cargarRespondidos(0);
    }, [cargarRespondidos]);

    const irAPagina = (pagina: number) => {
        setCargandoRespondidos(true);
        return cargarRespondidos(pagina);
    };

    // El pedido respondido sale de «Por responder», y «Respondidos» vuelve a la primera página, donde queda primero.
    const alResponder = (respondido: SolicitudDeCancelacion) => {
        setPendientes((actuales) => actuales.filter((p) => p.id !== respondido.id));
        setAviso(avisoDe(respondido));
        irAPagina(0);
    };

    return (
        <DashboardLayout title="Pedidos de cancelación" navItems={NAV_ADMIN}>
            {/* Con role="status", el lector de pantalla lee el aviso cuando aparece. La caja está siempre, aunque
                vacía: si naciera junto con el aviso, algunos lectores no lo leerían. */}
            <div role="status">{aviso && <p className="text-green-700 text-sm mb-4">{aviso}</p>}</div>

            <div className="space-y-8">
                <section>
                    <h2 id="pedidos-por-responder" className="text-lg font-semibold">
                        Por responder
                    </h2>
                    <p className="text-sm text-gray-500 mb-3">
                        Los médicos no cancelan sus consultas: piden la cancelación, con su motivo, y tú decides.
                    </p>
                    {cargandoPendientes ? (
                        <Spinner />
                    ) : errorPendientes ? (
                        <p className="text-red-500 text-sm">{errorPendientes}</p>
                    ) : pendientes.length === 0 ? (
                        <p className="text-gray-500 text-sm">No hay pedidos por responder.</p>
                    ) : (
                        <ul aria-labelledby="pedidos-por-responder" className="space-y-3">
                            {pendientes.map((p) => (
                                <li key={p.id}>
                                    <PedidoDeCancelacionCard pedido={p} ahora={ahora} onRespondido={alResponder} />
                                </li>
                            ))}
                        </ul>
                    )}
                </section>

                <section>
                    <h2 id="pedidos-respondidos" className="text-lg font-semibold mb-3">
                        Respondidos
                    </h2>
                    {errorRespondidos && <p className="text-red-500 text-sm mb-3">{errorRespondidos}</p>}
                    {cargandoRespondidos && !respondidos ? (
                        <Spinner />
                    ) : respondidos && respondidos.content.length > 0 ? (
                        <>
                            <ul aria-labelledby="pedidos-respondidos" className="space-y-3">
                                {respondidos.content.map((p) => (
                                    <li key={p.id}>
                                        <Respondido pedido={p} />
                                    </li>
                                ))}
                            </ul>
                            <Paginacion
                                pagina={respondidos.page.number}
                                totalPaginas={respondidos.page.totalPages}
                                onCambiar={irAPagina}
                                deshabilitada={cargandoRespondidos}
                            />
                        </>
                    ) : (
                        !errorRespondidos && (
                            <p className="text-gray-500 text-sm">Todavía no se respondió ningún pedido.</p>
                        )
                    )}
                </section>
            </div>
        </DashboardLayout>
    );
};

export default AdminCancelacionesPage;
