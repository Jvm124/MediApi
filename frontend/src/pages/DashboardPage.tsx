import { useEffect, useState } from 'react';
import { Search, Calendar } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import DashboardLayout from '@/components/dashboard/DashboardLayout';
import { NAV_PACIENTE } from '@/components/dashboard/navPaciente';
import AppointmentCard from '@/components/dashboard/AppointmentCard';
import Card from '@/components/ui/Card';
import Spinner from '@/components/ui/Spinner';
import { appointmentsApi } from '@/api/appointmentsApi';
import { useHoraActual } from '@/hooks/useHoraActual';
import { getErrorMessage } from '@/utils/getErrorMessage';
import { conArticulo, formatFecha } from '@/utils/formatFecha';
import { conQuienYCuando } from '@/utils/avisos';
import { ESPECIALIDAD_TEXTO } from '@/utils/especialidades';
import type { Appointment, EstadoAlReservar } from '@/types/appointment.types';

// Para buscar sin distinguir mayúsculas ni tildes: «Cardiología» y «cardiologia» quedan las dos «cardiologia».
// normalize('NFD') separa la letra de su tilde (á queda a + ´) y \p{M} borra esas marcas, también la de la ñ.
const normalizar = (texto: string) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

// Lo que muestra la tarjeta de una cita (médico, especialidad, fecha y hora), listo para comparar. Se busca en lo
// que se ve: la especialidad con su nombre, no el enum.
const textoDeLaCita = (cita: Appointment) => {
    const { fecha, hora } = formatFecha(cita.fecha);
    return normalizar(`${cita.medicoNombre} ${ESPECIALIDAD_TEXTO[cita.especialidad]} ${fecha} ${hora}`);
};

const DashboardPage = () => {
    const location = useLocation();
    const navigate = useNavigate();
    // La cita recién reservada, si se llegó desde «Reservar cita». Se guarda al abrir la página, porque el efecto
    // de más abajo borra el estado de la navegación.
    const [reservada] = useState(() => (location.state as EstadoAlReservar | null)?.reservada ?? null);
    const [appointments, setAppointments] = useState<Appointment[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [query, setQuery] = useState('');
    const [aviso, setAviso] = useState('');
    // Cada tarjeta mira esta hora para saber si todavía se puede cancelar su cita.
    const ahora = useHoraActual();

    useEffect(() => {
        appointmentsApi
            .getMyAppointments()
            .then(setAppointments)
            // Sin mock: si falla, mostramos el error real (usando tu helper).
            .catch((err) => setError(getErrorMessage(err, 'No se pudieron cargar tus citas')))
            .finally(() => setLoading(false));
    }, []);

    // Sin esto, al recargar la página o al volver con «Atrás», el aviso de la reserva saldría otra vez, como si se
    // hubiera reservado de nuevo.
    useEffect(() => {
        if (location.state) navigate(location.pathname, { replace: true, state: null });
    }, [location, navigate]);

    // El buscador filtra al escribir: quedan las citas que tienen todas las palabras buscadas, en cualquier orden.
    const palabras = normalizar(query).split(/\s+/).filter(Boolean);
    const visibles = appointments.filter((cita) => {
        const texto = textoDeLaCita(cita);
        return palabras.every((palabra) => texto.includes(palabra));
    });

    // La cancelada ya no está programada: sale de la lista, como saldría al volver a pedirla.
    const alCancelar = (cita: Appointment) => {
        const { fecha, hora } = formatFecha(cita.fecha);
        // Sin punto final: la hora ya termina con el de «a. m.» o «p. m.».
        setAviso(`Se canceló tu cita del ${fecha} a ${conArticulo(hora)}`);
        setAppointments((actuales) => actuales.filter((c) => c.id !== cita.id));
    };

    // El aviso de la reserva sale cuando terminan de cargar las citas, con la caja de role="status" ya en la página:
    // así el lector de pantalla lo lee. Si después se cancela una cita, el aviso de la cancelación lo reemplaza.
    const avisoVisible = aviso || (reservada && !loading ? `Reservaste tu cita ${conQuienYCuando(reservada)}` : '');

    return (
        <DashboardLayout title="Mis citas" navItems={NAV_PACIENTE}>
            <div className="space-y-8">
                {/* El buscador va sobre la lista: la barra de arriba es la del panel, igual para todos los roles. */}
                <div className="max-w-xl relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                    <input
                        type="search"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Buscar en tus citas..."
                        aria-label="Buscar en tus citas"
                        className="w-full bg-blue-100 rounded-full pl-10 pr-4 py-2 focus:outline-hidden focus:ring-2 focus:ring-primary"
                    />
                </div>

                <section>
                    <h2 id="citas-programadas" className="text-lg font-semibold mb-3">
                        Citas programadas
                    </h2>

                    {/* Con role="status", el lector de pantalla lee el aviso cuando aparece. La caja está siempre,
                        también mientras cargan las citas, y aunque vacía: si naciera junto con el aviso, algunos
                        lectores no lo leerían. */}
                    <div role="status">
                        {avisoVisible && <p className="text-green-700 text-sm mb-3">{avisoVisible}</p>}
                    </div>

                    {loading ? (
                        <Spinner />
                    ) : error ? (
                        <p className="text-red-500 text-sm">{error}</p>
                    ) : appointments.length === 0 ? (
                        <p className="text-gray-500 text-sm">No tienes citas programadas todavía.</p>
                    ) : visibles.length === 0 ? (
                        <p className="text-gray-500 text-sm">Ninguna cita coincide con tu búsqueda.</p>
                    ) : (
                        <ul aria-labelledby="citas-programadas" className="space-y-3">
                            {visibles.map((a) => (
                                <li key={a.id}>
                                    <AppointmentCard appointment={a} ahora={ahora} onCancelada={alCancelar} />
                                </li>
                            ))}
                        </ul>
                    )}
                </section>

                <section className="grid grid-cols-2 gap-4 max-w-md">
                    {/* Una tarjeta blanca, como las del panel, para que se vea sobre el fondo gris. */}
                    <Link to="/reservar" className="rounded-2xl">
                        <Card className="p-6 flex flex-col items-center gap-2 hover:shadow-md transition">
                            <Calendar size={48} className="text-primary" />
                            <span className="text-sm font-medium">Reservar cita médica</span>
                        </Card>
                    </Link>
                </section>
            </div>
        </DashboardLayout>
    );
};

export default DashboardPage;
