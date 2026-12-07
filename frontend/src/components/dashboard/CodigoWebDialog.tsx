import { useEffect, useRef, useState } from 'react';
import Button from '@/components/ui/Button';
import { ESTILO_DIALOGO } from '@/components/dashboard/estiloDialogo';
import { pacientesApi } from '@/api/pacientesApi';
import { getErrorMessage } from '@/utils/getErrorMessage';
import { formatFecha } from '@/utils/formatFecha';
import type { CodigoDeActivacion } from '@/types/paciente.types';

interface Props {
    // El paciente que recibe el código, con el correo de su ficha.
    paciente: { id: number; nombre: string; email: string };
    // Se llama al cerrarse, con un botón o con la tecla Esc.
    onCerrar: () => void;
}

// El código web de un paciente de mostrador (BUG-11): con él, su DNI y la contraseña que elija, activa su cuenta
// web. Antes de generarlo, recuerda pedir el DNI (el código vale porque recepción ve al paciente en persona) y
// confirmar el correo con el que entrará: si está mal, se corrige en la lista (docs/adr/0012).
// Después lo muestra una sola vez, con el correo con el que entrará y hasta cuándo sirve.
// Es un <dialog> del navegador. showModal() lo pone delante de la página, que deja de responder mientras está
// abierto, lleva el foco adentro y hace que Esc lo cierre. Un clic fuera no lo cierra, para no perder el código.
const CodigoWebDialog = ({ paciente, onCerrar }: Props) => {
    const dialogo = useRef<HTMLDialogElement>(null);
    const [codigo, setCodigo] = useState<CodigoDeActivacion | null>(null);
    const [generando, setGenerando] = useState(false);
    const [error, setError] = useState('');

    // Se abre al aparecer. En desarrollo, StrictMode corre el efecto dos veces, y la segunda ya lo encuentra abierto.
    useEffect(() => {
        const elemento = dialogo.current;
        if (elemento && !elemento.open) elemento.showModal();
    }, []);

    const generar = async () => {
        setGenerando(true);
        setError('');
        try {
            setCodigo(await pacientesApi.generarCodigoDeActivacion(paciente.id));
        } catch (err) {
            setError(getErrorMessage(err, 'No se pudo generar el código'));
        } finally {
            setGenerando(false);
        }
    };

    // close() dispara el evento close, como Esc: los dos terminan en onCerrar.
    const cerrar = () => dialogo.current?.close();

    const vence = codigo ? formatFecha(codigo.vence) : null;

    return (
        <dialog ref={dialogo} onClose={onCerrar} aria-labelledby="codigo-web-titulo" className={ESTILO_DIALOGO}>
            <h2 id="codigo-web-titulo" className="text-lg font-semibold">
                Código web de {paciente.nombre}
            </h2>

            {codigo && vence ? (
                <>
                    <div className="mt-4 rounded-xl bg-gray-50 py-4 text-center">
                        <p className="font-mono text-3xl font-bold tracking-widest">{codigo.codigo}</p>
                    </div>
                    <p className="mt-4 text-sm">
                        Correo para entrar: <span className="font-medium break-all">{codigo.correo}</span>
                    </p>
                    {/* Sin punto final: la hora ya termina con el de «a. m.» o «p. m.». La hora va junta: en un
                        teléfono se partía entre «a.» y «m.». */}
                    <p className="mt-1 text-sm">
                        Vence el {vence.fecha} a las <span className="whitespace-nowrap">{vence.hora}</span>
                    </p>
                    {/* MediApi no envía correos (ADR 0008): recepción entrega el código en persona. */}
                    <p className="mt-4 text-sm text-gray-500">
                        Dáselo ahora, en persona: la app no lo envía por correo y no se vuelve a mostrar. El
                        paciente lo escribe con su DNI en «Activar cuenta», desde la página para iniciar sesión.
                    </p>
                    <Button type="button" className="mt-6 w-full" onClick={cerrar} autoFocus>
                        Listo
                    </Button>
                </>
            ) : (
                <>
                    <p className="mt-2 text-sm text-gray-600">
                        Con este código, el paciente activa su cuenta web. Antes de generarlo, pide su DNI y comprueba
                        que es {paciente.nombre}.
                    </p>
                    <p className="mt-2 text-sm text-gray-600">
                        Entrará con el correo{' '}
                        <span className="font-medium text-gray-900 break-all">{paciente.email}</span>. Confírmalo
                        con el paciente: si está mal, cancela y corrígelo en la lista.
                    </p>
                    <p className="mt-2 text-sm text-gray-600">Si ya tenía un código, el anterior deja de servir.</p>
                    {error && (
                        <p className="mt-4 text-sm text-red-500" role="alert">
                            {error}
                        </p>
                    )}
                    <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                        <Button type="button" variant="ghost" onClick={cerrar}>
                            Cancelar
                        </Button>
                        <Button type="button" onClick={generar} isLoading={generando}>
                            Generar código
                        </Button>
                    </div>
                </>
            )}
        </dialog>
    );
};

export default CodigoWebDialog;
