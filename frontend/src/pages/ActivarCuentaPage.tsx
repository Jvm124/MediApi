import { useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from 'react-router-dom';
import PublicLayout from '@/components/layout/PublicLayout';
import Input from '@/components/ui/Input';
import PasswordInput from '@/components/ui/PasswordInput';
import Button from '@/components/ui/Button';
import { authApi } from '@/api/authApi';
import { useAuth } from '@/hooks/useAuth';
import { activarCuentaSchema, type ActivarCuentaFormData } from '@/schemas/activarCuentaSchema';
import { getErrorMessage } from '@/utils/getErrorMessage';

// La cuenta ya activa: el correo con el que se entra y, si no se pudo iniciar sesión, por qué ('' si se pudo).
interface CuentaYaActiva {
    correo: string;
    errorAlEntrar: string;
}

// text-balance reparte el texto en líneas de largo parecido: en un teléfono no queda una palabra sola al final.
const TITULO = 'text-center text-2xl font-bold mb-1 text-balance';
const TEXTO = 'text-center text-gray-500 text-sm text-balance';

// El fondo azul y la tarjeta blanca, como en el login.
const Tarjeta = ({ children }: { children: ReactNode }) => (
    <PublicLayout showFooter={false}>
        <div className="bg-primary min-h-[calc(100vh-64px)] flex items-center justify-center px-4 py-12">
            <div className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-md">{children}</div>
        </div>
    </PublicLayout>
);

// Lo que se ve con la cuenta ya activa. Si se pudo iniciar sesión, el botón lleva al panel; si no, al login.
const CuentaActiva = ({ correo, errorAlEntrar }: CuentaYaActiva) => {
    const navigate = useNavigate();
    return (
        <>
            <h2 className={TITULO}>Tu cuenta web está activa</h2>
            <p className={TEXTO}>Para entrar, usa este correo y la contraseña que acabas de elegir:</p>
            {/* wrap-break-word corta el correo solo si no cabe en una línea entera. */}
            <p className="mt-4 rounded-xl bg-gray-50 px-4 py-3 text-center font-medium wrap-break-word">{correo}</p>
            {errorAlEntrar && (
                <p className="text-red-500 text-sm text-center mt-4" role="alert">
                    No se pudo iniciar tu sesión. {errorAlEntrar}
                </p>
            )}
            {/* autoFocus: el formulario desapareció, y con él el botón que tenía el foco. */}
            <Button
                type="button"
                className="w-full mt-6"
                onClick={() => navigate(errorAlEntrar ? '/login' : '/paciente')}
                autoFocus
            >
                {errorAlEntrar ? 'Ir a iniciar sesión' : 'Ir a mi panel'}
            </Button>
        </>
    );
};

// Activar la cuenta web (BUG-11), para el paciente que se registró en recepción: tiene ficha, pero no cuenta web.
// Escribe su DNI, el código que le dieron allí y la contraseña que elige. Entra con el correo de su ficha, que no
// escribió aquí: por eso, al terminar, la página se lo muestra.
const ActivarCuentaPage = () => {
    const { login } = useAuth();
    const [serverError, setServerError] = useState('');
    const [activa, setActiva] = useState<CuentaYaActiva | null>(null);

    const {
        register,
        handleSubmit,
        formState: { errors, isSubmitting },
    } = useForm<ActivarCuentaFormData>({ resolver: zodResolver(activarCuentaSchema) });

    // Inicia sesión con la cuenta recién activada. No lanza errores: devuelve el mensaje, o '' si entró.
    const entrar = async (correo: string, contrasenia: string): Promise<string> => {
        try {
            await login({ correo, contrasenia });
            return '';
        } catch (err) {
            return getErrorMessage(err, 'Inténtalo desde la página para iniciar sesión.');
        }
    };

    const onSubmit = async ({ documento, codigo, contrasenia }: ActivarCuentaFormData) => {
        setServerError('');
        try {
            const { correo } = await authApi.activarCuenta({ documento, codigo, contrasenia });
            // Desde aquí la cuenta ya está activa y el código ya no sirve: si se volviera a enviar el formulario, el
            // backend diría que no es válido. Por eso, aunque no se pueda entrar, el formulario ya no se muestra.
            setActiva({ correo, errorAlEntrar: await entrar(correo, contrasenia) });
        } catch (err) {
            setServerError(getErrorMessage(err, 'No se pudo activar la cuenta'));
        }
    };

    if (activa) {
        return (
            <Tarjeta>
                <CuentaActiva {...activa} />
            </Tarjeta>
        );
    }

    return (
        <Tarjeta>
            <h2 className={TITULO}>Activa tu cuenta web</h2>
            <p className={TEXTO}>
                Para pacientes registrados en recepción: escribe tu DNI y el código que te dieron allí, y elige una
                contraseña.
            </p>
            <p className={`${TEXTO} mt-2 mb-6`}>¿No tienes código, o ya venció? Pide uno en recepción.</p>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
                <Input
                    placeholder="DNI"
                    maxLength={8}
                    inputMode="numeric"
                    {...register('documento')}
                    error={errors.documento?.message}
                />
                {/* Se ve en mayúsculas, como lo da recepción, aunque se escriba en minúsculas. Sin autocompletar ni
                    corrector: no es una palabra. */}
                <Input
                    placeholder="Código de recepción"
                    autoComplete="off"
                    autoCapitalize="characters"
                    autoCorrect="off"
                    spellCheck={false}
                    className="uppercase placeholder:normal-case"
                    {...register('codigo')}
                    error={errors.codigo?.message}
                />
                <PasswordInput
                    placeholder="Contraseña"
                    autoComplete="new-password"
                    {...register('contrasenia')}
                    error={errors.contrasenia?.message}
                />
                <PasswordInput
                    placeholder="Repetir contraseña"
                    autoComplete="new-password"
                    {...register('repetirContrasenia')}
                    error={errors.repetirContrasenia?.message}
                />
                <div className="flex items-start gap-2 text-sm">
                    <input type="checkbox" id="terminos" {...register('aceptaTerminos')} className="mt-1" />
                    <label htmlFor="terminos">
                        He leído y acepto los{' '}
                        {/* Se abren en otra pestaña, para no perder lo que ya se escribió en el formulario. */}
                        <Link to="/terms" target="_blank" className="text-primary underline">
                            Términos y Condiciones
                        </Link> de MediApi
                    </label>
                </div>
                {errors.aceptaTerminos && <p className="text-red-500 text-xs">{errors.aceptaTerminos.message}</p>}

                {serverError && (
                    <p className="text-red-500 text-sm text-center" role="alert">
                        {serverError}
                    </p>
                )}

                <div className="flex flex-col gap-2">
                    <Button type="submit" isLoading={isSubmitting}>
                        Activar mi cuenta
                    </Button>
                    <Link to="/login" className="text-center text-gray-500 hover:underline text-sm">
                        Cancelar
                    </Link>
                </div>
            </form>
        </Tarjeta>
    );
};

export default ActivarCuentaPage;
