import { useEffect, useState } from 'react';
import { Search, Calendar } from 'lucide-react';
import { Link } from 'react-router-dom';
import Sidebar from '@/components/dashboard/Sidebar';
import AppointmentCard from '@/components/dashboard/AppointmentCard';
import Spinner from '@/components/ui/Spinner';
import { appointmentsApi } from '@/api/appointmentsApi';
import { getErrorMessage } from '@/utils/getErrorMessage';
import { formatFecha } from '@/utils/formatFecha';
import type { Appointment } from '@/types/appointment.types';

// Para buscar sin distinguir mayúsculas ni tildes: «Cardiología» y CARDIOLOGIA quedan las dos «cardiologia».
// normalize('NFD') separa la letra de su tilde (á queda a + ´) y \p{M} borra esas marcas, también la de la ñ.
const normalizar = (texto: string) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

// Lo que muestra la tarjeta de una cita (médico, especialidad, fecha y hora), listo para comparar.
const textoDeLaCita = (cita: Appointment) => {
    const { fecha, hora } = formatFecha(cita.fecha);
    return normalizar(`${cita.medicoNombre} ${cita.especialidad} ${fecha} ${hora}`);
};

const DashboardPage = () => {
    const [appointments, setAppointments] = useState<Appointment[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [query, setQuery] = useState('');

    useEffect(() => {
        appointmentsApi
            .getMyAppointments()
            .then(setAppointments)
            // Sin mock: si falla, mostramos el error real (usando tu helper).
            .catch((err) => setError(getErrorMessage(err, 'No se pudieron cargar tus citas')))
            .finally(() => setLoading(false));
    }, []);

    // El buscador filtra al escribir: quedan las citas que tienen todas las palabras buscadas, en cualquier orden.
    const palabras = normalizar(query).split(/\s+/).filter(Boolean);
    const visibles = appointments.filter((cita) => {
        const texto = textoDeLaCita(cita);
        return palabras.every((palabra) => texto.includes(palabra));
    });

    if (loading) return <Spinner fullScreen />;

    return (
        <div className="min-h-screen bg-white">
            <header className="flex items-center p-4 gap-4 border-b">
                <Sidebar />

                <div className="flex-1 max-w-xl mx-auto relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                    <input
                        type="search"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Buscar en tus citas..."
                        className="w-full bg-blue-100 rounded-full pl-10 pr-4 py-2 focus:outline-hidden focus:ring-2 focus:ring-primary"
                    />
                </div>
            </header>

            <main className="max-w-5xl mx-auto p-6 space-y-8">
                <section>
                    <h2 className="text-lg font-semibold mb-3">Citas programadas</h2>

                    {error ? (
                        <p className="text-red-500 text-sm">{error}</p>
                    ) : appointments.length === 0 ? (
                        <p className="text-gray-500 text-sm">No tienes citas programadas todavía.</p>
                    ) : visibles.length === 0 ? (
                        <p className="text-gray-500 text-sm">Ninguna cita coincide con tu búsqueda.</p>
                    ) : (
                        <div className="space-y-3">
                            {visibles.map((a) => (
                                <AppointmentCard key={a.id} appointment={a} />
                            ))}
                        </div>
                    )}
                </section>

                <section className="grid grid-cols-2 gap-4 max-w-md">
                    <Link
                        to="/reservar"
                        className="border rounded-lg p-6 flex flex-col items-center gap-2 hover:shadow-md transition"
                    >
                        <Calendar size={48} className="text-primary" />
                        <span className="text-sm font-medium">Reservar cita médica</span>
                    </Link>
                </section>
            </main>
        </div>
    );
};

export default DashboardPage;
