import { useId, useState, type FormEvent } from 'react';
import type { CancelacionPedida, MedicoAppointment } from '@/types/appointment.types';
import { appointmentsApi } from '@/api/appointmentsApi';
import { conArticulo, formatFecha } from '@/utils/formatFecha';
import { getErrorMessage } from '@/utils/getErrorMessage';
import Card from '@/components/ui/Card';
import StatusBadge from '@/components/ui/StatusBadge';

// Como en el backend (Consulta.ESPERA_PARA_NO_ASISTIO): «No asistió» se marca desde 30 minutos después de la hora de
// la consulta, el rango promedio de una consulta (docs/adr/0020).
const ESPERA_PARA_NO_ASISTIO_MS = 30 * 60 * 1000;

// Como en el backend (DatosPedidoDeCancelacion): el motivo del pedido va de 10 a 500 caracteres (docs/adr/0021).
const MOTIVO_MINIMO = 10;
const MOTIVO_MAXIMO = 500;

// Cómo se cierra una consulta de la agenda: el paciente vino y lo atendieron, o no vino.
export type Cierre = 'ATENDIDA' | 'NO_ASISTIO';

// Lo que guarda cada cierre en el backend, y el mensaje si falla sin decir por qué.
const CIERRES: Record<Cierre, { guardar: (id: number) => Promise<void>; siFalla: string }> = {
    ATENDIDA: { guardar: (id) => appointmentsApi.atender(id), siFalla: 'No se pudo marcar como atendida' },
    NO_ASISTIO: { guardar: (id) => appointmentsApi.marcarNoAsistio(id), siFalla: 'No se pudo marcar «No asistió»' },
};

// Lo que se abre debajo de la consulta: la pregunta de «No asistió» o el pedido de cancelación.
type Panel = 'NO_ASISTIO' | 'CANCELACION';

interface Props {
    appointment: MedicoAppointment;
    // La hora del navegador, en milisegundos, como Date.now().
    ahora: number;
    // Ya se guardó: la página la quita de la agenda y avisa.
    onCerrada: (appointment: MedicoAppointment, cierre: Cierre) => void;
    // Ya se pidió la cancelación: la página guarda cómo quedó el pedido y avisa.
    onCancelacionPedida: (appointment: MedicoAppointment, pedido: CancelacionPedida) => void;
}

// La edad para leer: «36 años», «1 año», y «menos de 1 año» para un bebé.
const edadParaLeer = (edad: number) => {
    if (edad === 0) return 'menos de 1 año';
    return edad === 1 ? '1 año' : `${edad} años`;
};

const botonClaro =
    'border border-gray-300 text-gray-700 text-sm font-medium px-4 py-2 rounded-lg enabled:hover:bg-gray-100 ' +
    'disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap';
const botonSecundario =
    'px-4 py-2 rounded-md text-sm font-medium text-gray-700 enabled:hover:bg-gray-100 disabled:opacity-50';
const botonOscuro =
    'px-4 py-2 rounded-md text-sm font-medium bg-gray-800 text-white enabled:hover:bg-gray-900 disabled:opacity-50';

// Una consulta de la agenda del médico. Antes de su hora, el médico puede pedir la cancelación, con su motivo, y la
// aprueba o no la administración (docs/adr/0021). «Marcar atendida» se puede desde la hora de la consulta, y «No
// asistió», desde 30 minutos después. «No asistió» primero pregunta, porque no se deshace: la consulta ya no se
// podrá marcar como atendida.
const MedicoAppointmentCard = ({ appointment, ahora, onCerrada, onCancelacionPedida }: Props) => {
    const [panel, setPanel] = useState<Panel | null>(null);
    // Al cerrar el panel sin hacer nada, el foco vuelve al botón que lo abrió, y quien usa el teclado sigue donde
    // estaba.
    const [volverA, setVolverA] = useState<Panel | null>(null);
    const [guardando, setGuardando] = useState<Cierre | 'CANCELACION' | null>(null);
    const [error, setError] = useState('');
    const [motivo, setMotivo] = useState('');
    const [errorDelMotivo, setErrorDelMotivo] = useState('');
    const idDelMotivo = useId();
    const { fecha, hora } = formatFecha(appointment.fecha);
    // La fecha llega sin zona horaria y el navegador la lee en su hora local, igual que formatFecha. Si su reloj va
    // adelantado, el backend tiene la última palabra, y su mensaje sale en la tarjeta.
    const inicio = new Date(appointment.fecha).getTime();
    // Como en el backend (BUG-10), solo se marca como atendida desde su hora.
    const yaEsLaHora = inicio <= ahora;
    const desdeNoAsistio = new Date(inicio + ESPERA_PARA_NO_ASISTIO_MS);
    const yaPuedeNoAsistio = desdeNoAsistio.getTime() <= ahora;
    const { hora: horaDeNoAsistio } = formatFecha(desdeNoAsistio.toISOString());
    // El último pedido de cancelación, si lo hay. Solo importa antes de la hora: desde ella, la consulta ya no se
    // cancela, y el médico la marca como atendida o «No asistió».
    const pedido = yaEsLaHora ? null : appointment.cancelacion;

    const abrir = (cual: Panel) => {
        setPanel(cual);
        setError('');
    };

    const volver = () => {
        setVolverA(panel);
        setPanel(null);
        setError('');
        setErrorDelMotivo('');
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

    const pedirCancelacion = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const texto = motivo.trim();
        if (texto.length < MOTIVO_MINIMO) {
            setErrorDelMotivo(`Escribe al menos ${MOTIVO_MINIMO} caracteres`);
            return;
        }
        setErrorDelMotivo('');
        setError('');
        setGuardando('CANCELACION');
        try {
            const nuevo = await appointmentsApi.pedirCancelacion(appointment.id, texto);
            setPanel(null);
            setMotivo('');
            onCancelacionPedida(appointment, nuevo); // la página guarda el pedido y avisa
        } catch (err) {
            setError(getErrorMessage(err, 'No se pudo pedir la cancelación'));
        } finally {
            setGuardando(null);
        }
    };

    const avisoDeError = error ? (
        <p className="text-red-600 text-sm" role="alert">
            {error}
        </p>
    ) : null;

    // A la izquierda de «Marcar atendida»: «No asistió» desde la hora; antes, «Pedir cancelación», o cómo va el
    // pedido si espera respuesta.
    const accionDeLaIzquierda = yaEsLaHora ? (
        <button
            type="button"
            onClick={() => abrir('NO_ASISTIO')}
            disabled={!yaPuedeNoAsistio || guardando !== null}
            autoFocus={volverA === 'NO_ASISTIO'}
            className={botonClaro}
        >
            No asistió
        </button>
    ) : pedido?.estado === 'PENDIENTE' ? (
        <span className="self-center text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-100 text-amber-800
            whitespace-nowrap">
            Cancelación pedida
        </span>
    ) : (
        <button
            type="button"
            onClick={() => abrir('CANCELACION')}
            disabled={guardando !== null}
            autoFocus={volverA === 'CANCELACION'}
            className={botonClaro}
        >
            Pedir cancelación
        </button>
    );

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
                    panel === null && (
                        // ml-auto: en una pantalla angosta, los botones bajan a su propia fila y quedan a la derecha.
                        <div className="ml-auto flex flex-col items-end gap-1">
                            <div className="flex flex-wrap justify-end gap-2">
                                {accionDeLaIzquierda}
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

            {/* Cómo va el pedido de cancelación. Si se rechazó, se puede volver a pedir. */}
            {panel === null && pedido?.estado === 'PENDIENTE' && (
                <p className="mt-3 text-sm text-gray-500">
                    Si la administración aprueba tu pedido, la consulta sale de tu agenda.
                </p>
            )}
            {panel === null && pedido?.estado === 'RECHAZADA' && (
                <p className="mt-3 text-sm text-gray-700 bg-gray-50 rounded-md px-3 py-2">
                    {/* La respuesta va entre comillas: es lo que escribió el administrador, tal cual. */}
                    La administración no aprobó la cancelación: «{pedido.respuesta}»
                </p>
            )}

            {/* El error de «Marcar atendida». El de cada panel sale dentro del panel. */}
            {panel === null && avisoDeError && <div className="mt-3">{avisoDeError}</div>}

            {panel === 'NO_ASISTIO' && (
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
                            onClick={volver}
                            disabled={guardando !== null}
                            autoFocus
                            className={botonSecundario}
                        >
                            No
                        </button>
                        <button
                            type="button"
                            onClick={() => cerrar('NO_ASISTIO')}
                            disabled={guardando !== null}
                            className={botonOscuro}
                        >
                            {guardando === 'NO_ASISTIO' ? 'Guardando…' : 'Sí, no asistió'}
                        </button>
                    </div>
                </div>
            )}

            {panel === 'CANCELACION' && (
                <form
                    onSubmit={pedirCancelacion}
                    noValidate
                    className="mt-4 pt-4 border-t border-gray-100 flex flex-col gap-3"
                >
                    <div>
                        <label htmlFor={idDelMotivo} className="text-sm font-medium">
                            ¿Por qué necesitas cancelar la consulta de {appointment.pacienteNombre}?
                        </label>
                        <p id={`${idDelMotivo}-ayuda`} className="text-sm text-gray-500">
                            Lo revisa la administración. Si aprueba la cancelación, la clínica le avisa al paciente.
                        </p>
                    </div>
                    <textarea
                        id={idDelMotivo}
                        value={motivo}
                        onChange={(e) => setMotivo(e.target.value)}
                        rows={3}
                        maxLength={MOTIVO_MAXIMO}
                        autoFocus
                        aria-invalid={errorDelMotivo ? true : undefined}
                        aria-describedby={`${idDelMotivo}-ayuda${errorDelMotivo ? ` ${idDelMotivo}-error` : ''}`}
                        className={`input-field resize-y ${errorDelMotivo ? 'border-red-500' : ''}`}
                    />
                    {errorDelMotivo && (
                        <p id={`${idDelMotivo}-error`} className="text-red-500 text-xs">
                            {errorDelMotivo}
                        </p>
                    )}
                    {avisoDeError}
                    <div className="flex justify-end gap-2">
                        <button
                            type="button"
                            onClick={volver}
                            disabled={guardando !== null}
                            className={botonSecundario}
                        >
                            Volver
                        </button>
                        <button type="submit" disabled={guardando !== null} className={botonOscuro}>
                            {guardando === 'CANCELACION' ? 'Enviando…' : 'Pedir cancelación'}
                        </button>
                    </div>
                </form>
            )}
        </Card>
    );
};

export default MedicoAppointmentCard;
