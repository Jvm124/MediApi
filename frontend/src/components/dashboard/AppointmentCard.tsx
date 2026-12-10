import { useState } from 'react';
import type { Appointment } from '@/types/appointment.types';
import { appointmentsApi } from '@/api/appointmentsApi';
import { formatFecha } from '@/utils/formatFecha';
import { getErrorMessage } from '@/utils/getErrorMessage';
import { ESPECIALIDAD_TEXTO } from '@/utils/especialidades';
import Card from '@/components/ui/Card';
import StatusBadge from '@/components/ui/StatusBadge';

// Como en el backend (ValidadorHorarioAntecedencia), una cita se puede cancelar hasta 24 horas antes.
const PLAZO_PARA_CANCELAR_MS = 24 * 60 * 60 * 1000;

interface Props {
    appointment: Appointment;
    // La hora del navegador, en milisegundos, como Date.now().
    ahora: number;
    onCancelada: (appointment: Appointment) => void;
}

// Una cita del paciente. «Cancelar» primero pregunta, y solo «Sí, cancelar» llama al backend. El paciente no elige
// el motivo: el backend pone «El paciente desistió».
const AppointmentCard = ({ appointment, ahora, onCancelada }: Props) => {
    const [preguntando, setPreguntando] = useState(false);
    // Al responder «No», el foco vuelve a «Cancelar», y quien usa el teclado sigue donde estaba.
    const [volverAlBoton, setVolverAlBoton] = useState(false);
    const [cancelando, setCancelando] = useState(false);
    const [error, setError] = useState('');
    const { fecha, hora } = formatFecha(appointment.fecha);
    // La fecha llega sin zona horaria y el navegador la lee en su hora local, igual que formatFecha. Si su reloj no
    // coincide con el de la clínica, el backend tiene la última palabra, y su mensaje sale en la tarjeta.
    const aTiempo = new Date(appointment.fecha).getTime() - ahora >= PLAZO_PARA_CANCELAR_MS;

    const preguntar = () => {
        setPreguntando(true);
        setError('');
    };

    const responderNo = () => {
        setPreguntando(false);
        setVolverAlBoton(true);
    };

    const cancelar = async () => {
        setCancelando(true);
        setError('');
        try {
            await appointmentsApi.cancelar(appointment.id);
            onCancelada(appointment); // la página la quita de la lista
        } catch (err) {
            // Por ejemplo, si ya faltan menos de 24 horas: el mensaje es el del backend.
            setError(getErrorMessage(err, 'No se pudo cancelar la cita'));
            setCancelando(false);
        }
    };

    return (
        <Card className="p-4">
            <div className="flex items-center justify-between gap-4">
                <div>
                    <h3 className="font-semibold text-gray-900">{appointment.medicoNombre}</h3>
                    <p className="text-sm text-gray-500">
                        {ESPECIALIDAD_TEXTO[appointment.especialidad]} · {fecha} · {hora}
                    </p>
                </div>

                {appointment.estado === 'PROGRAMADA' ? (
                    !preguntando && (
                        <div className="flex flex-col items-end gap-1">
                            <button
                                type="button"
                                onClick={preguntar}
                                disabled={!aTiempo}
                                autoFocus={volverAlBoton}
                                className="text-sm font-medium text-red-600 enabled:hover:underline
                                    disabled:text-gray-400 disabled:cursor-not-allowed"
                            >
                                Cancelar
                            </button>
                            {!aTiempo && (
                                <span className="text-xs text-gray-500 text-right text-balance">
                                    Hasta 24 horas antes
                                </span>
                            )}
                        </div>
                    )
                ) : (
                    <StatusBadge estado={appointment.estado} />
                )}
            </div>

            {preguntando && (
                <div className="mt-4 pt-4 border-t border-gray-100 flex flex-col gap-3">
                    <p className="text-sm font-medium">¿Cancelar esta cita?</p>
                    {error && (
                        <p className="text-red-600 text-sm" role="alert">
                            {error}
                        </p>
                    )}
                    <div className="flex justify-end gap-2">
                        {/* El foco empieza en «No», la respuesta que no cambia nada. */}
                        <button
                            type="button"
                            onClick={responderNo}
                            disabled={cancelando}
                            autoFocus
                            className="px-4 py-2 rounded-md text-sm font-medium text-gray-700 enabled:hover:bg-gray-100
                                disabled:opacity-50"
                        >
                            No
                        </button>
                        <button
                            type="button"
                            onClick={cancelar}
                            disabled={cancelando}
                            className="px-4 py-2 rounded-md text-sm font-medium bg-red-600 text-white
                                enabled:hover:bg-red-700 disabled:opacity-50"
                        >
                            {cancelando ? 'Cancelando…' : 'Sí, cancelar'}
                        </button>
                    </div>
                </div>
            )}
        </Card>
    );
};

export default AppointmentCard;
