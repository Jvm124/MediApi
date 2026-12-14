import { useEffect, useState } from 'react';
import { CalendarDays, UserCog } from 'lucide-react';
import DashboardLayout, { type NavItem } from '@/components/dashboard/DashboardLayout';
import MedicoAppointmentCard, { type Cierre } from '@/components/dashboard/MedicoAppointmentCard';
import Card from '@/components/ui/Card';
import Spinner from '@/components/ui/Spinner';
import { appointmentsApi } from '@/api/appointmentsApi';
import { useHoraActual } from '@/hooks/useHoraActual';
import { comoDia } from '@/utils/dias';
import { getErrorMessage } from '@/utils/getErrorMessage';
import type { CancelacionPedida, MedicoAppointment } from '@/types/appointment.types';

const nav: NavItem[] = [
    { label: 'Mi agenda', to: '/medico', icon: CalendarDays },
    { label: 'Mi perfil', to: '/medico/perfil', icon: UserCog },
];

// El día de una consulta, AAAA-MM-DD. La fecha llega sin zona horaria («2026-12-10T10:00:00»): sus 10 primeras
// letras son el día, el mismo que lee el navegador.
const diaDe = (cita: MedicoAppointment) => cita.fecha.slice(0, 10);

// Lo que dice el aviso verde cuando se cierra una consulta.
const AVISOS: Record<Cierre, (paciente: string) => string> = {
    ATENDIDA: (paciente) => `Se marcó como atendida la consulta de ${paciente}`,
    NO_ASISTIO: (paciente) => `Se marcó que ${paciente} no asistió`,
};

// La agenda del médico en tres partes: los días anteriores que quedaron sin marcar, hoy y los próximos días
// (docs/adr/0020). El backend solo manda las consultas programadas, de la más próxima a la más lejana.
const MedicoDashboardPage = () => {
    const [citas, setCitas] = useState<MedicoAppointment[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [aviso, setAviso] = useState('');
    // Cada tarjeta mira esta hora para saber si ya llegó la de su consulta, y la página, para saber qué día es hoy.
    const ahora = useHoraActual();

    useEffect(() => {
        appointmentsApi
            .getMedicoAppointments()
            .then(setCitas)
            .catch((err) => setError(getErrorMessage(err, 'No se pudieron cargar tus consultas')))
            .finally(() => setLoading(false));
    }, []);

    // La consulta cerrada ya no está programada: sale de la agenda, como saldría al volver a pedirla.
    const alCerrar = (cita: MedicoAppointment, cierre: Cierre) => {
        setAviso(AVISOS[cierre](cita.pacienteNombre));
        setCitas((actuales) => actuales.filter((c) => c.id !== cita.id));
    };

    // La consulta sigue en la agenda, con su pedido de cancelación: la cancela un administrador, si lo aprueba
    // (docs/adr/0021).
    const alPedirCancelacion = (cita: MedicoAppointment, pedido: CancelacionPedida) => {
        setAviso(`Se pidió la cancelación de la consulta de ${cita.pacienteNombre}`);
        setCitas((actuales) => actuales.map((c) => (c.id === cita.id ? { ...c, cancelacion: pedido } : c)));
    };

    // Los días AAAA-MM-DD se comparan como texto: el orden alfabético es el del calendario.
    const hoy = comoDia(new Date(ahora));
    const anteriores = citas.filter((c) => diaDe(c) < hoy);
    const deHoy = citas.filter((c) => diaDe(c) === hoy);
    const proximas = citas.filter((c) => diaDe(c) > hoy);

    // Las consultas de una parte de la agenda. La lista lleva por nombre el título de su parte.
    const lista = (grupo: MedicoAppointment[], idDelTitulo: string) => (
        <ul aria-labelledby={idDelTitulo} className="space-y-3">
            {grupo.map((c) => (
                <li key={c.id}>
                    <MedicoAppointmentCard
                        appointment={c}
                        ahora={ahora}
                        onCerrada={alCerrar}
                        onCancelacionPedida={alPedirCancelacion}
                    />
                </li>
            ))}
        </ul>
    );

    return (
        <DashboardLayout title="Mi agenda" navItems={nav}>
            {/* Con role="status", el lector de pantalla lee el aviso cuando aparece. La caja está siempre, aunque
                vacía: si naciera junto con el aviso, algunos lectores no lo leerían. */}
            <div role="status">{aviso && <p className="text-green-700 text-sm mb-4">{aviso}</p>}</div>

            {loading ? (
                <Spinner />
            ) : error ? (
                <p className="text-red-500 text-sm">{error}</p>
            ) : citas.length === 0 ? (
                <Card className="p-6 text-center text-gray-500 text-sm">No tienes consultas programadas.</Card>
            ) : (
                <div className="space-y-8">
                    {/* Solo si quedó alguna: el médico todavía tiene que marcar si el paciente vino. */}
                    {anteriores.length > 0 && (
                        <section>
                            <h2 id="agenda-anteriores" className="text-lg font-semibold">
                                Días anteriores
                            </h2>
                            <p className="text-sm text-gray-500 mb-3">
                                {/* &nbsp;: «No asistió» no se parte en dos líneas. */}
                                Siguen como programadas: márcalas como atendidas o como «No&nbsp;asistió».
                            </p>
                            {lista(anteriores, 'agenda-anteriores')}
                        </section>
                    )}

                    <section>
                        <h2 id="agenda-hoy" className="text-lg font-semibold mb-3">
                            Hoy
                        </h2>
                        {deHoy.length > 0 ? (
                            lista(deHoy, 'agenda-hoy')
                        ) : (
                            <p className="text-gray-500 text-sm">No tienes consultas hoy.</p>
                        )}
                    </section>

                    <section>
                        <h2 id="agenda-proximas" className="text-lg font-semibold mb-3">
                            Próximos días
                        </h2>
                        {proximas.length > 0 ? (
                            lista(proximas, 'agenda-proximas')
                        ) : (
                            <p className="text-gray-500 text-sm">No tienes consultas en los próximos días.</p>
                        )}
                    </section>
                </div>
            )}
        </DashboardLayout>
    );
};

export default MedicoDashboardPage;
