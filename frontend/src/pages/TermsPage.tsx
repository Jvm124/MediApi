import type { ReactNode } from 'react';
import PublicLayout from '@/components/layout/PublicLayout';

// Los términos y condiciones y la política de privacidad, a los que lleva la casilla del registro y de la activación
// de la cuenta web. Es un BORRADOR: falta que lo revise un abogado, y los datos de la clínica, que van entre
// corchetes. La política sigue la Ley 29733 de Protección de Datos Personales y su reglamento (Decreto Supremo
// 016-2024-JUS). Lo que falta decidir está en docs/ideas/ideas-y-debates.md.

// Un dato que falta completar. Va resaltado para que se vea.
const Falta = ({ children }: { children: ReactNode }) => (
    <mark className="rounded-sm bg-amber-100 px-1 text-amber-900">[{children}]</mark>
);

const Apartado = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
    <section className="space-y-3">
        <h3 className="text-lg font-semibold text-gray-900">{titulo}</h3>
        {children}
    </section>
);

const Lista = ({ children }: { children: ReactNode }) => (
    <ul className="list-disc space-y-2 pl-6">{children}</ul>
);

const TermsPage = () => {
    return (
        <PublicLayout>
            <article className="max-w-3xl mx-auto px-6 py-16 space-y-12 text-gray-700 leading-relaxed">
                <header className="space-y-4">
                    <h1 className="text-2xl font-bold text-gray-900">
                        Términos y condiciones, y política de privacidad
                    </h1>
                    <div
                        role="note"
                        className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
                    >
                        <p className="font-semibold">Borrador</p>
                        <p>
                            Este texto todavía no lo revisó un abogado, y faltan los datos de la clínica, que van entre
                            corchetes. Antes de usar MediApi con pacientes reales hay que completarlo y aprobarlo.
                        </p>
                    </div>
                    <nav aria-label="En esta página" className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                        <a href="#terminos" className="text-primary underline">Términos y condiciones</a>
                        <a href="#privacidad" className="text-primary underline">Política de privacidad</a>
                    </nav>
                </header>

                {/* scroll-mt-24: al saltar a esta parte, el menú de arriba (que se queda fijo) no tapa el título. */}
                <section id="terminos" className="space-y-8 scroll-mt-24">
                    <h2 className="text-xl font-bold text-gray-900">Términos y condiciones</h2>

                    <Apartado titulo="1. Quiénes somos">
                        <p>
                            MediApi es el sistema de citas médicas de <Falta>razón social de la clínica</Falta>, con
                            RUC <Falta>número de RUC</Falta> y domicilio en <Falta>dirección de la clínica</Falta> (en
                            adelante, «la clínica»). Al crear tu cuenta, o al activarla con el código que te da
                            recepción, aceptas estos términos.
                        </p>
                    </Apartado>

                    <Apartado titulo="2. Para qué sirve MediApi">
                        <p>
                            Para reservar y ver tus citas con los médicos de la clínica. MediApi no da diagnósticos ni
                            consejos médicos, y no es un servicio de emergencias: ante una emergencia, llama al 106
                            (SAMU) o ve a la emergencia más cercana.
                        </p>
                    </Apartado>

                    <Apartado titulo="3. Tu cuenta">
                        <Lista>
                            <li>
                                Para crearla debes ser mayor de edad. <Falta>Cómo se registra a un menor de edad</Falta>
                            </li>
                            <li>
                                Los datos que das deben ser verdaderos y tuyos: tu nombre, tu DNI, tu fecha de
                                nacimiento, tu correo y tu teléfono.
                            </li>
                            <li>
                                Tu contraseña es secreta: no la compartas. Si crees que otra persona la conoce, avisa a
                                la clínica.
                            </li>
                            <li>
                                La clínica puede suspender o dar de baja una cuenta con datos falsos o que se use para
                                algo distinto de reservar citas. Si tu cuenta se suspende o se da de baja, tus citas
                                programadas se cancelan.
                            </li>
                        </Lista>
                    </Apartado>

                    <Apartado titulo="4. Las citas">
                        <Lista>
                            <li>
                                Se reservan de lunes a sábado, para empezar entre las 7:00 y las 18:00, y con al menos
                                30 minutos de anticipación. No puedes tener dos citas de la misma especialidad el mismo
                                día.
                            </li>
                            <li>
                                Puedes cancelar una cita desde «Mis citas» o en recepción, con al menos 24 horas de
                                anticipación. Una cita cancelada deja de aparecer en «Mis citas».
                            </li>
                            <li>
                                Si no llegas a tu cita, tu médico puede registrar que no asististe, desde 30 minutos
                                después de su hora.
                            </li>
                            <li>
                                Tu médico no cancela tus citas por su cuenta: si no puede atenderte, pide la
                                cancelación con su motivo, y la administración de la clínica decide. Si la aprueba, la
                                clínica te avisa por teléfono.
                            </li>
                            <li>
                                Si un médico deja de atender en la clínica, sus citas programadas se cancelan y dejan de
                                aparecer en «Mis citas».{' '}
                                <Falta>Cómo avisa la clínica para reprogramarlas</Falta>
                            </li>
                        </Lista>
                    </Apartado>

                    <Apartado titulo="5. Si MediApi no funciona">
                        <p>
                            La clínica procura que MediApi funcione siempre, pero puede haber pausas por mantenimiento o
                            por fallas. Si no puedes reservar por la web, puedes hacerlo en recepción o llamando al{' '}
                            <Falta>teléfono de la clínica</Falta>.
                        </p>
                    </Apartado>

                    <Apartado titulo="6. Cambios en estos términos">
                        <p>
                            Si estos términos cambian, la versión nueva se publicará en esta página con su fecha.{' '}
                            <Falta>Si hay que aceptarlos de nuevo para seguir usando la cuenta</Falta>
                        </p>
                    </Apartado>

                    <Apartado titulo="7. Reclamos y leyes">
                        <p>
                            Estos términos se rigen por las leyes del Perú. Si tienes un reclamo, puedes usar el Libro
                            de Reclamaciones de la clínica: <Falta>dónde está, en la clínica o en internet</Falta>.
                        </p>
                    </Apartado>
                </section>

                <section id="privacidad" className="space-y-8 scroll-mt-24">
                    <div className="space-y-3">
                        <h2 className="text-xl font-bold text-gray-900">Política de privacidad</h2>
                        <p>
                            Explica qué datos personales guarda MediApi, para qué los usa y cuáles son tus derechos,
                            según la Ley N.º 29733, Ley de Protección de Datos Personales, y su reglamento (Decreto
                            Supremo N.º 016-2024-JUS).
                        </p>
                    </div>

                    <Apartado titulo="1. Quién es responsable de tus datos">
                        <p>
                            La clínica: <Falta>razón social</Falta>, RUC <Falta>número de RUC</Falta>,{' '}
                            <Falta>dirección</Falta>. Para cualquier consulta sobre tus datos, escribe a{' '}
                            <Falta>correo para temas de privacidad</Falta> o pregunta en recepción. Su oficial de
                            protección de datos personales es <Falta>nombre o cargo</Falta>.
                        </p>
                    </Apartado>

                    <Apartado titulo="2. Qué datos guarda MediApi">
                        <Lista>
                            <li>
                                Tus datos de identificación y de contacto: nombre completo, DNI, fecha de nacimiento,
                                correo, teléfono y dirección.
                            </li>
                            <li>
                                Tu cuenta: tu correo y tu contraseña. La contraseña se guarda cifrada, de una forma que
                                nadie puede leer, ni siquiera la clínica.
                            </li>
                            <li>
                                Tus citas: con qué médico y de qué especialidad, la fecha y la hora, y si se atendió,
                                si no asististe o si se canceló, y por qué.
                            </li>
                        </Lista>
                        <p>
                            La especialidad de tus citas dice algo de tu salud. Por eso, para la ley son datos
                            sensibles, que se protegen más. MediApi no guarda historias clínicas, diagnósticos ni
                            recetas.
                        </p>
                    </Apartado>

                    <Apartado titulo="3. Para qué los usa">
                        <Lista>
                            <li>Para crear y mantener tu cuenta.</li>
                            <li>
                                Para reservar, mostrar y cancelar tus citas, y para avisarte por teléfono si la clínica
                                cancela una.
                            </li>
                            <li>
                                Para que tu médico vea en su agenda tu nombre, tu edad y la hora de tu cita, y para que
                                recepción pueda reservar o cancelar citas por ti.
                            </li>
                            <li>
                                Para cuidar la seguridad: por ejemplo, el inicio de sesión se bloquea un rato después de
                                varios intentos fallidos.
                            </li>
                        </Lista>
                        <p>No los usa para publicidad, y no los vende ni los cede a nadie para eso.</p>
                    </Apartado>

                    <Apartado titulo="4. Tu consentimiento">
                        <p>
                            Al registrarte en la web, o al activar tu cuenta con el código de recepción, marcas que
                            aceptas estos términos y esta política. Si te registran en recepción,{' '}
                            <Falta>cómo queda constancia de tu consentimiento</Falta>. Puedes retirar tu consentimiento
                            cuando quieras (ver «Tus derechos»), pero sin tus datos la clínica no puede darte citas por
                            la web.
                        </p>
                    </Apartado>

                    <Apartado titulo="5. Quién ve tus datos">
                        <Lista>
                            <li>
                                El personal de la clínica, solo lo que necesita para su trabajo: recepción ve tus datos
                                de identificación y de contacto, y tus citas; tu médico, tu nombre, tu edad y las citas
                                que tienes con él o con ella; y quien administra MediApi, las cuentas y, si tu médico
                                pide cancelar una de tus citas, esa cita, tu nombre y tu teléfono, para avisarte.
                            </li>
                            <li>
                                La empresa que guarda los datos en sus servidores: <Falta>nombre y país</Falta>. Si los
                                servidores están fuera del Perú, tus datos salen del país, y la ley pide avisarte.
                            </li>
                            <li>
                                Google: para mostrar la letra de la página, tu navegador la descarga de Google Fonts, y
                                Google recibe tu dirección IP.
                            </li>
                        </Lista>
                    </Apartado>

                    <Apartado titulo="6. Cuánto tiempo se guardan">
                        <p>
                            Mientras tengas tu cuenta y, después,{' '}
                            <Falta>el tiempo que la clínica deba conservarlos</Falta>. Si tu cuenta se da de baja, ya no
                            podrás entrar, pero tus datos y tus citas se conservan ese tiempo.
                        </p>
                    </Apartado>

                    <Apartado titulo="7. Tus derechos">
                        <p>
                            Puedes pedir ver tus datos (acceso), corregirlos (rectificación), que se borren
                            (cancelación) u oponerte a que se usen para algo (oposición), y también retirar tu
                            consentimiento. Escribe a <Falta>correo para temas de privacidad</Falta> o acércate a
                            recepción con tu DNI. La clínica te responderá en los plazos que fija el reglamento. Si no
                            te responde, o no estás de acuerdo con su respuesta, puedes reclamar ante la Autoridad
                            Nacional de Protección de Datos Personales, del Ministerio de Justicia y Derechos Humanos.
                        </p>
                    </Apartado>

                    <Apartado titulo="8. Cómo se cuidan tus datos">
                        <Lista>
                            <li>La contraseña se guarda cifrada, y nadie puede leerla.</li>
                            <li>Cada persona de la clínica solo ve lo que su trabajo necesita.</li>
                            <li>Después de varios intentos fallidos, el inicio de sesión se bloquea un rato.</li>
                            <li>
                                Tu sesión se guarda solo en esa pestaña del navegador, y se cierra al cerrarla. MediApi
                                no usa cookies.
                            </li>
                            <li>
                                <Falta>
                                    La conexión con MediApi va cifrada (HTTPS): se completa al publicarla en internet
                                </Falta>
                            </li>
                        </Lista>
                    </Apartado>

                    <Apartado titulo="9. Registro del banco de datos">
                        <p>
                            El banco de datos de pacientes de la clínica está inscrito en el Registro Nacional de
                            Protección de Datos Personales con el código <Falta>código de inscripción</Falta>.
                        </p>
                    </Apartado>

                    <Apartado titulo="10. Cambios en esta política">
                        <p>Si esta política cambia, la versión nueva se publicará en esta página con su fecha.</p>
                    </Apartado>
                </section>

                <p className="text-sm text-gray-500">Borrador del 6 de diciembre de 2026.</p>
            </article>
        </PublicLayout>
    );
};

export default TermsPage;
