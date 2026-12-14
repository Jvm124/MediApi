import { useId, useState, type FormEvent } from 'react';
import { cancelacionesApi } from '@/api/cancelacionesApi';
import { conArticulo, formatFecha } from '@/utils/formatFecha';
import { ESPECIALIDAD_TEXTO } from '@/utils/especialidades';
import { getErrorMessage } from '@/utils/getErrorMessage';
import Card from '@/components/ui/Card';
import type { EstadoConsulta } from '@/types/appointment.types';
import type { SolicitudDeCancelacion } from '@/types/cancelacion.types';

// Como en el backend (DatosRechazoDeCancelacion): la respuesta va hasta 500 caracteres, lo que cabe en la base.
const RESPUESTA_MAXIMA = 500;

// Lo que se abre debajo del pedido: la pregunta antes de aprobar o el formulario para rechazar.
type Panel = 'APROBAR' | 'RECHAZAR';

// Qué le pasó a una consulta que ya no está programada.
const YA_NO_ESTA_PROGRAMADA: Record<Exclude<EstadoConsulta, 'PROGRAMADA'>, string> = {
    CANCELADA: 'ya se canceló',
    ATENDIDA: 'ya se atendió',
    NO_ASISTIO: 'ya se marcó que el paciente no asistió',
};

interface Props {
    pedido: SolicitudDeCancelacion;
    // La hora del navegador, en milisegundos, como Date.now().
    ahora: number;
    // Ya se respondió: la página lo pasa a «Respondidos» y avisa.
    onRespondido: (respondido: SolicitudDeCancelacion) => void;
}

const botonSecundario =
    'px-4 py-2 rounded-md text-sm font-medium text-gray-700 enabled:hover:bg-gray-100 disabled:opacity-50';
const botonOscuro =
    'px-4 py-2 rounded-md text-sm font-medium bg-gray-800 text-white enabled:hover:bg-gray-900 disabled:opacity-50';

// Un pedido de cancelación de un médico, por responder (docs/adr/0021). Aprobar primero pregunta, porque no se
// deshace: la consulta se cancela. Rechazar pide escribir por qué, y el médico lo ve en su agenda. Si la consulta ya
// no se puede cancelar (ya pasó su hora, o el paciente la canceló), solo se puede rechazar, para cerrar el pedido.
const PedidoDeCancelacionCard = ({ pedido, ahora, onRespondido }: Props) => {
    const [panel, setPanel] = useState<Panel | null>(null);
    // Al cerrar el panel sin hacer nada, el foco vuelve al botón que lo abrió.
    const [volverA, setVolverA] = useState<Panel | null>(null);
    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState('');
    const [respuesta, setRespuesta] = useState('');
    const [errorDeLaRespuesta, setErrorDeLaRespuesta] = useState('');
    const idDeLaRespuesta = useId();
    const consulta = formatFecha(pedido.fechaConsulta);
    const pedidoEn = formatFecha(pedido.pedidaEn);
    // Por qué ya no se puede aprobar, si es el caso. El backend lo revisa igual: esto evita un clic que fallaría.
    const porQueNoSeAprueba =
        pedido.estadoConsulta !== 'PROGRAMADA'
            ? `La consulta ${YA_NO_ESTA_PROGRAMADA[pedido.estadoConsulta]}: ya no hace falta cancelarla.`
            : new Date(pedido.fechaConsulta).getTime() <= ahora
              ? 'Ya pasó la hora de la consulta: ya no se puede cancelar.'
              : '';

    const abrir = (cual: Panel) => {
        setPanel(cual);
        setError('');
    };

    const volver = () => {
        setVolverA(panel);
        setPanel(null);
        setError('');
        setErrorDeLaRespuesta('');
    };

    // Si falla, el mensaje (el del backend, si lo hay) sale en el panel, y se puede volver a intentar.
    const responder = async (guardar: () => Promise<SolicitudDeCancelacion>, siFalla: string) => {
        setGuardando(true);
        setError('');
        try {
            onRespondido(await guardar()); // la página lo pasa a «Respondidos»
        } catch (err) {
            setError(getErrorMessage(err, siFalla));
            setGuardando(false);
        }
    };

    const rechazar = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const texto = respuesta.trim();
        if (!texto) {
            setErrorDeLaRespuesta('Escribe por qué no se aprueba');
            return;
        }
        setErrorDeLaRespuesta('');
        responder(() => cancelacionesApi.rechazar(pedido.id, texto), 'No se pudo rechazar el pedido');
    };

    const avisoDeError = error ? (
        <p className="text-red-600 text-sm" role="alert">
            {error}
        </p>
    ) : null;

    return (
        <Card className="p-4">
            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                <div>
                    <h3 className="font-semibold text-gray-900">
                        {pedido.medicoNombre}
                        <span className="font-normal text-gray-500"> · {ESPECIALIDAD_TEXTO[pedido.especialidad]}</span>
                    </h3>
                    <p className="text-sm text-gray-500">
                        Consulta con {pedido.pacienteNombre}: {consulta.fecha} · {consulta.hora}
                    </p>
                </div>
                <p className="text-xs text-gray-500">
                    Pedido el {pedidoEn.fecha}, a {conArticulo(pedidoEn.hora)}
                </p>
            </div>

            {/* El motivo, con las palabras del médico. */}
            <p className="mt-3 text-sm text-gray-800 border-l-4 border-amber-300 pl-3 whitespace-pre-line">
                {pedido.motivo}
            </p>

            {porQueNoSeAprueba && (
                <p className="mt-3 text-sm text-amber-800 bg-amber-50 rounded-md px-3 py-2">
                    {porQueNoSeAprueba} Recházalo para cerrar el pedido.
                </p>
            )}

            {panel === null && (
                <div className="mt-4 flex flex-wrap justify-end gap-2">
                    <button
                        type="button"
                        onClick={() => abrir('RECHAZAR')}
                        autoFocus={volverA === 'RECHAZAR'}
                        className="border border-gray-300 text-gray-700 text-sm font-medium px-4 py-2 rounded-lg
                            hover:bg-gray-100"
                    >
                        Rechazar
                    </button>
                    <button
                        type="button"
                        onClick={() => abrir('APROBAR')}
                        disabled={porQueNoSeAprueba !== ''}
                        autoFocus={volverA === 'APROBAR'}
                        className="bg-primary text-white text-sm font-medium px-4 py-2 rounded-lg
                            enabled:hover:bg-primary-dark disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        Aprobar
                    </button>
                </div>
            )}

            {panel === 'APROBAR' && (
                <div className="mt-4 pt-4 border-t border-gray-100 flex flex-col gap-3">
                    <div>
                        <p className="text-sm font-medium">¿Aprobar la cancelación?</p>
                        <p className="text-sm text-gray-500">
                            La consulta de {pedido.pacienteNombre} se cancela, y hay que avisarle por teléfono.
                        </p>
                    </div>
                    {avisoDeError}
                    <div className="flex justify-end gap-2">
                        {/* El foco empieza en «No», la respuesta que no cambia nada. */}
                        <button
                            type="button"
                            onClick={volver}
                            disabled={guardando}
                            autoFocus
                            className={botonSecundario}
                        >
                            No
                        </button>
                        <button
                            type="button"
                            onClick={() =>
                                responder(() => cancelacionesApi.aprobar(pedido.id), 'No se pudo aprobar el pedido')
                            }
                            disabled={guardando}
                            className={botonOscuro}
                        >
                            {guardando ? 'Guardando…' : 'Sí, cancelar la consulta'}
                        </button>
                    </div>
                </div>
            )}

            {panel === 'RECHAZAR' && (
                <form onSubmit={rechazar} noValidate className="mt-4 pt-4 border-t border-gray-100 flex flex-col gap-3">
                    <div>
                        <label htmlFor={idDeLaRespuesta} className="text-sm font-medium">
                            ¿Por qué no se aprueba?
                        </label>
                        <p id={`${idDeLaRespuesta}-ayuda`} className="text-sm text-gray-500">
                            Lo verá {pedido.medicoNombre} en su agenda.
                        </p>
                    </div>
                    <textarea
                        id={idDeLaRespuesta}
                        value={respuesta}
                        onChange={(e) => setRespuesta(e.target.value)}
                        rows={3}
                        maxLength={RESPUESTA_MAXIMA}
                        autoFocus
                        aria-invalid={errorDeLaRespuesta ? true : undefined}
                        aria-describedby={`${idDeLaRespuesta}-ayuda${
                            errorDeLaRespuesta ? ` ${idDeLaRespuesta}-error` : ''
                        }`}
                        className={`input-field resize-y ${errorDeLaRespuesta ? 'border-red-500' : ''}`}
                    />
                    {errorDeLaRespuesta && (
                        <p id={`${idDeLaRespuesta}-error`} className="text-red-500 text-xs">
                            {errorDeLaRespuesta}
                        </p>
                    )}
                    {avisoDeError}
                    <div className="flex justify-end gap-2">
                        <button type="button" onClick={volver} disabled={guardando} className={botonSecundario}>
                            Volver
                        </button>
                        <button type="submit" disabled={guardando} className={botonOscuro}>
                            {guardando ? 'Guardando…' : 'Rechazar el pedido'}
                        </button>
                    </div>
                </form>
            )}
        </Card>
    );
};

export default PedidoDeCancelacionCard;
