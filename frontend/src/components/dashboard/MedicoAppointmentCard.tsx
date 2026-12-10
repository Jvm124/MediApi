import { useState } from 'react';
import type { MedicoAppointment } from '@/types/appointment.types';
import { appointmentsApi } from '@/api/appointmentsApi';
import { conArticulo, formatFecha } from '@/utils/formatFecha';
import { getErrorMessage } from '@/utils/getErrorMessage';
import Card from '@/components/ui/Card';
import StatusBadge from '@/components/ui/StatusBadge';

// Como en el backend (Consulta.ESPERA_PARA_NO_ASISTIO): «No asistió» se marca desde 30 minutos después de la hora de
// la consulta, el rango promedio de una consulta (docs/adr/0020).
const ESPERA_PARA_NO_ASISTIO_MS = 30 * 60 * 1000;

// Cómo se cierra una consulta de la agenda: el paciente vino y lo atendieron, o no vino.
export type Cierre = 'ATENDIDA' | 'NO_ASISTIO';

// Lo que guarda cada cierre en el backend, y el mensaje si falla sin decir por qué.
const CIERRES: Record<Cierre, { guardar: (id: number) => Promise<void>; siFalla: string }> = {
    ATENDIDA: { guardar: (id) => appointmentsApi.atender(id), siFalla: 'No se pudo marcar como atendida' },
    NO_ASISTIO: { guardar: (id) => appointmentsApi.marcarNoAsistio(id), siFalla: 'No se pudo marcar «No asistió»' },
};

interface Props {
    appointment: MedicoAppointment;
    // La hora del navegador, en milisegundos, como Date.now().
    ahora: number;
    // Ya se guardó: la página la quita de la agenda y avisa.
    onCerrada: (appointment: MedicoAppointment, cierre: Cierre) => void;
}

// La edad para leer: «36 años», «1 año», y «menos de 1 año» para un bebé.
const edadParaLeer = (edad: number) => {
    if (edad === 0) return 'menos de 1 año';
    return edad === 1 ? '1 año' : `${edad} años`;
};

// Una consulta de la agenda del médico. «Marcar atendida» se puede desde la hora de la consulta, y «No asistió»,
// desde 30 minutos después. «No asistió» primero pregunta, porque no se deshace: la consulta ya no se podrá marcar
// como atendida.
const MedicoAppointmentCard = ({ appointment, ahora, onCerrada }: Props) => {
    const [preguntando, setPreguntando] = useState(false);
    // Al responder «No», el foco vuelve a «No asistió», y quien usa el teclado sigue donde estaba.
    const [volverAlBoton, setVolverAlBoton] = useState(false);
    const [guardando, setGuardando] = useState<Cierre | null>(null);
    const [error, setError] = useState('');
    const { fecha, hora } = formatFecha(appointment.fecha);
    // La fecha llega sin zona horaria y el navegador la lee en su hora local, igual que formatFecha. Si su reloj va
    // adelantado, el backend tiene la última palabra, y su mensaje sale en la tarjeta.
    const inicio = new Date(appointment.fecha).getTime();
    // Como en el backend (BUG-10), solo se marca como atendida desde su hora.
    const yaEsLaHora = inicio <= ahora;
    const desdeNoAsistio = new Date(inicio + ESPERA_PARA_NO_ASISTIO_MS);
    const yaPuedeNoAsistio = desdeNoAsistio.getTime() <= ahora;
    const { hora: horaDeNoAsistio } = formatFecha(desdeNoAsistio.toISOString());

    const preguntar = () => {
        setPreguntando(true);
        setError('');
    };

    const responderNo = () => {
        setPreguntando(false);
        setVolverAlBoton(true);
    };

    const cerrar = async (cierre: Cierre) => {
        setGuardando(cierre);
        setError('');
        try {
            await CIERRES[cierre].guardar(appointment.id);
            onCerrada(appointment, cierre); // la página la quita de la agenda
        } catch (err) {
            // Por ejemplo, si el reloj del navegador va adelantado: el mensaje es el del backend.
            setError(getErrorMessage(err, CIERRES[cierre].siFalla));
            setGuardando(null);
        }
    };

    const avisoDeError = error ? (
        <p className="text-red-600 text-sm" role="alert">
            {error}
        </p>
    ) : null;

    return (
        <Card className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
                <div>
                    <h3 className="font-semibold text-gray-900">
                        {appointment.pacienteNombre}
                        {/* La edad, si se sabe (docs/adr/0019): el médico ve la edad, no la fecha de nacimiento. */}
                        {typeof appointment.pacienteEdad === 'number' && (
                            <span className="font-normal text-gray-500">
                                , {edadParaLeer(appointment.pacienteEdad)}
                            </span>
                        )}
                    </h3>
                    <p className="text-sm text-gray-500">{fecha} · {hora}</p>
                </div>

                {appointment.estado !== 'PROGRAMADA' ? (
                    <StatusBadge estado={appointment.estado} />
                ) : (
                    !preguntando && (
                        // ml-auto: en una pantalla angosta, los botones bajan a su propia fila y quedan a la derecha.
                        <div className="ml-auto flex flex-col items-end gap-1">
                            <div className="flex flex-wrap justify-end gap-2">
                                {/* Antes de la hora no sale: el paciente todavía puede llegar. */}
                                {yaEsLaHora && (
                                    <button
                                        type="button"
                                        onClick={preguntar}
                                        disabled={!yaPuedeNoAsistio || guardando !== null}
                                        autoFocus={volverAlBoton}
                                        className="border border-gray-300 text-gray-700 text-sm font-medium px-4 py-2
                                            rounded-lg enabled:hover:bg-gray-100 disabled:opacity-50
                                            disabled:cursor-not-allowed whitespace-nowrap"
                                    >
                                        No asistió
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={() => cerrar('ATENDIDA')}
                                    disabled={!yaEsLaHora || guardando !== null}
                                    className="bg-primary text-white text-sm font-medium px-4 py-2 rounded-lg
                                        enabled:hover:bg-primary-dark disabled:opacity-50 disabled:cursor-not-allowed
                                        whitespace-nowrap"
                                >
                                    {guardando === 'ATENDIDA' ? 'Guardando…' : 'Marcar atendida'}
                                </button>
                            </div>
                            {!yaEsLaHora ? (
                                <span className="text-xs text-gray-500 text-right text-balance">
                                    Desde la hora de la consulta
                                </span>
                            ) : (
                                !yaPuedeNoAsistio && (
                                    <span className="text-xs text-gray-500 text-right text-balance">
                                        «No&nbsp;asistió», desde {conArticulo(horaDeNoAsistio)}
                                    </span>
                                )
                            )}
                        </div>
                    )
                )}
            </div>

            {/* El error de «Marcar atendida». El de «No asistió» sale junto a la pregunta. */}
            {!preguntando && avisoDeError && <div className="mt-3">{avisoDeError}</div>}

            {preguntando && (
                <div className="mt-4 pt-4 border-t border-gray-100 flex flex-col gap-3">
                    <div>
                        <p className="text-sm font-medium">¿{appointment.pacienteNombre} no vino a su consulta?</p>
                        <p className="text-sm text-gray-500">Después ya no se podrá marcar como atendida.</p>
                    </div>
                    {avisoDeError}
                    <div className="flex justify-end gap-2">
                        {/* El foco empieza en «No», la respuesta que no cambia nada. */}
                        <button
                            type="button"
                            onClick={responderNo}
                            disabled={guardando !== null}
                            autoFocus
                            className="px-4 py-2 rounded-md text-sm font-medium text-gray-700 enabled:hover:bg-gray-100
                                disabled:opacity-50"
                        >
                            No
                        </button>
                        <button
                            type="button"
                            onClick={() => cerrar('NO_ASISTIO')}
                            disabled={guardando !== null}
                            className="px-4 py-2 rounded-md text-sm font-medium bg-gray-800 text-white
                                enabled:hover:bg-gray-900 disabled:opacity-50"
                        >
                            {guardando === 'NO_ASISTIO' ? 'Guardando…' : 'Sí, no asistió'}
                        </button>
                    </div>
                </div>
            )}
        </Card>
    );
};

export default MedicoAppointmentCard;
