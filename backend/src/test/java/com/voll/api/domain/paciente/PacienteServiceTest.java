package com.voll.api.domain.paciente;

import com.voll.api.domain.ValidacionException;
import com.voll.api.domain.consulta.CancelacionPorBaja;
import com.voll.api.domain.direccion.DatosDireccion;
import com.voll.api.domain.direccion.Direccion;
import com.voll.api.domain.usuario.EstadoUsuario;
import com.voll.api.domain.usuario.Rol;
import com.voll.api.domain.usuario.Usuario;
import com.voll.api.domain.usuario.UsuarioRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import static com.voll.api.infra.reloj.ConfiguracionDelReloj.ZONA_DE_LA_CLINICA;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.tuple;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/**
 * Prueba PacienteService sin Spring ni base de datos: los repositorios y el cifrado son simulados con Mockito, y la
 * hora de la clínica es un reloj parado (Clock.fixed).
 * <ul>
 *     <li>La baja de un paciente (eliminar). La puede pedir un administrador o el mismo paciente. Desde BUG-05, la
 *     baja apaga la ficha y también da de baja la cuenta, si el paciente tiene una.</li>
 *     <li>El código con el que un paciente de mostrador activa su cuenta web (generarCodigoDeActivacion, BUG-11),
 *     la activación con ese código (activarCuenta) y los mensajes del registro web cuando el DNI o el correo ya
 *     tienen ficha. Todo el camino, contra un MySQL de verdad, lo prueba ActivarCuentaConMySQLTest.</li>
 *     <li>La lista de recepción (listar), que dice qué pacientes ya tienen cuenta web, y su búsqueda por nombre o
 *     por DNI (docs/adr/0018).</li>
 *     <li>La corrección del correo de un paciente que todavía no tiene cuenta web (corregirCorreo,
 *     docs/adr/0012).</li>
 *     <li>«Mi perfil»: el paciente ve su ficha y corrige su teléfono y su dirección, pero no su nombre (miPerfil y
 *     actualizarPerfil, docs/adr/0017).</li>
 * </ul>
 */
@ExtendWith(MockitoExtension.class)
class PacienteServiceTest {

    private static final Long ID_PACIENTE = 2L;
    private static final String CORREO_PACIENTE = "paciente@ejemplo.com";
    private static final String CORREO_CORREGIDO = "luis.perez@ejemplo.com";
    private static final String DNI = "20000001";
    private static final String CODIGO = "K7MX3QPA";
    private static final String CONTRASENIA = "Clave-de-prueba-1";
    private static final String CODIGO_INVALIDO = "El DNI o el código no son válidos, o el código ya venció";
    // En la clínica son las 10:00 del 5 de diciembre de 2026.
    private static final LocalDateTime AHORA = LocalDateTime.of(2026, 12, 5, 10, 0);

    @Mock
    private PacienteRepository pacienteRepository;
    @Mock
    private UsuarioRepository usuarioRepository;
    @Mock
    private PasswordEncoder passwordEncoder;
    @Mock
    private CancelacionPorBaja cancelacionPorBaja;

    private PacienteService pacienteService;

    // Con la inyección por constructor (CAL-01), la prueba arma el servicio con piezas simuladas y con un reloj parado
    // en esa hora de Lima (SEC-07).
    @BeforeEach
    void crearServicio() {
        var reloj = Clock.fixed(AHORA.atZone(ZONA_DE_LA_CLINICA).toInstant(), ZONA_DE_LA_CLINICA);
        pacienteService = new PacienteService(pacienteRepository, usuarioRepository, passwordEncoder, reloj,
                cancelacionPorBaja);
    }

    @Test
    @DisplayName("Si un administrador da de baja a un paciente, su cuenta también queda de baja (BUG-05)")
    void unAdministradorDaDeBajaAUnPaciente() {
        var paciente = paciente();
        var cuenta = cuentaDe(paciente, EstadoUsuario.ACTIVO);
        when(pacienteRepository.findById(ID_PACIENTE)).thenReturn(Optional.of(paciente));
        when(usuarioRepository.findByPacienteId(ID_PACIENTE)).thenReturn(Optional.of(cuenta));

        pacienteService.eliminar(ID_PACIENTE, administrador());

        assertThat(paciente.getActivo()).isFalse();
        assertThat(cuenta.getEstado()).isEqualTo(EstadoUsuario.BAJA);
        // Sus consultas futuras se cancelan (docs/adr/0011).
        verify(cancelacionPorBaja).dePaciente(ID_PACIENTE);
    }

    @Test
    @DisplayName("Si un paciente se da de baja a sí mismo, su cuenta también queda de baja (BUG-05)")
    void unPacienteSeDaDeBaja() {
        var paciente = paciente();
        // La cuenta de la sesión la carga el filtro de seguridad, fuera de la transacción, y sus cambios no se
        // guardarían. Por eso son dos objetos: el servicio tiene que dar de baja la que le devuelve el repositorio.
        var cuentaDeLaSesion = cuentaDe(paciente, EstadoUsuario.ACTIVO);
        var cuenta = cuentaDe(paciente, EstadoUsuario.ACTIVO);
        when(pacienteRepository.findById(ID_PACIENTE)).thenReturn(Optional.of(paciente));
        when(usuarioRepository.findByPacienteId(ID_PACIENTE)).thenReturn(Optional.of(cuenta));

        pacienteService.eliminar(ID_PACIENTE, cuentaDeLaSesion);

        assertThat(paciente.getActivo()).isFalse();
        assertThat(cuenta.getEstado()).isEqualTo(EstadoUsuario.BAJA);
        verify(cancelacionPorBaja).dePaciente(ID_PACIENTE);
    }

    @Test
    @DisplayName("Un paciente de mostrador, sin cuenta, también se puede dar de baja")
    void unPacienteSinCuenta() {
        var paciente = paciente();
        when(pacienteRepository.findById(ID_PACIENTE)).thenReturn(Optional.of(paciente));
        // A findByPacienteId no se le prepara respuesta: Mockito devuelve Optional.empty(), o sea, no tiene cuenta.

        pacienteService.eliminar(ID_PACIENTE, administrador());

        assertThat(paciente.getActivo()).isFalse();
    }

    @Test
    @DisplayName("Si la cuenta del paciente ya estaba de baja, la baja no falla")
    void unPacienteConLaCuentaYaDeBaja() {
        var paciente = paciente();
        var cuenta = cuentaDe(paciente, EstadoUsuario.BAJA);
        when(pacienteRepository.findById(ID_PACIENTE)).thenReturn(Optional.of(paciente));
        when(usuarioRepository.findByPacienteId(ID_PACIENTE)).thenReturn(Optional.of(cuenta));

        pacienteService.eliminar(ID_PACIENTE, administrador());

        assertThat(paciente.getActivo()).isFalse();
        assertThat(cuenta.getEstado()).isEqualTo(EstadoUsuario.BAJA);
    }

    // ----- El código para activar la cuenta web (BUG-11) -----
    // A existsByPacienteId y existsByCorreo no se les prepara respuesta salvo que la prueba lo diga: Mockito devuelve
    // false, o sea, el paciente no tiene cuenta y nadie usa su correo.

    @Test
    @DisplayName("Recepción genera el código de un paciente de mostrador: se guarda su huella y vence en 7 días")
    void generaElCodigo() {
        var paciente = paciente();
        when(pacienteRepository.findById(ID_PACIENTE)).thenReturn(Optional.of(paciente));
        when(passwordEncoder.encode(anyString())).thenReturn("huella-del-codigo");

        var codigo = pacienteService.generarCodigoDeActivacion(ID_PACIENTE);

        // 8 caracteres del alfabeto, que no tiene 0, O, 1, I ni L, en dos grupos de 4.
        assertThat(codigo.codigo()).matches("[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}");
        assertThat(codigo.correo()).isEqualTo(CORREO_PACIENTE);
        assertThat(codigo.vence()).isEqualTo(AHORA.plusDays(7));
        // Se cifra el código sin el guion, y en la ficha queda solo su huella.
        verify(passwordEncoder).encode(codigo.codigo().replace("-", ""));
        assertThat(paciente.getCodigoActivacion()).isEqualTo("huella-del-codigo");
        assertThat(paciente.getCodigoActivacionVence()).isEqualTo(AHORA.plusDays(7));
    }

    @Test
    @DisplayName("Generar otro código reemplaza al anterior")
    void otroCodigoReemplazaAlAnterior() {
        var paciente = paciente();
        when(pacienteRepository.findById(ID_PACIENTE)).thenReturn(Optional.of(paciente));
        when(passwordEncoder.encode(anyString())).thenReturn("huella-del-primero", "huella-del-segundo");

        var primero = pacienteService.generarCodigoDeActivacion(ID_PACIENTE);
        var segundo = pacienteService.generarCodigoDeActivacion(ID_PACIENTE);

        assertThat(segundo.codigo()).isNotEqualTo(primero.codigo());
        assertThat(paciente.getCodigoActivacion()).isEqualTo("huella-del-segundo");
    }

    @Test
    @DisplayName("Si el paciente ya tiene cuenta web, no se le genera un código")
    void noHayCodigoSiYaTieneCuenta() {
        var paciente = paciente();
        when(pacienteRepository.findById(ID_PACIENTE)).thenReturn(Optional.of(paciente));
        when(usuarioRepository.existsByPacienteId(ID_PACIENTE)).thenReturn(true);

        assertThatThrownBy(() -> pacienteService.generarCodigoDeActivacion(ID_PACIENTE))
                .isInstanceOf(ValidacionException.class)
                .hasMessage("Este paciente ya tiene cuenta web: puede entrar con su correo");
        assertThat(paciente.getCodigoActivacion()).isNull();
    }

    @Test
    @DisplayName("Si otra cuenta ya usa el correo del paciente, no se le genera un código")
    void noHayCodigoSiOtraCuentaUsaSuCorreo() {
        var paciente = paciente();
        when(pacienteRepository.findById(ID_PACIENTE)).thenReturn(Optional.of(paciente));
        when(usuarioRepository.existsByCorreo(CORREO_PACIENTE)).thenReturn(true);

        assertThatThrownBy(() -> pacienteService.generarCodigoDeActivacion(ID_PACIENTE))
                .isInstanceOf(ValidacionException.class)
                .hasMessage("El correo de este paciente ya lo usa otra cuenta");
        assertThat(paciente.getCodigoActivacion()).isNull();
    }

    @Test
    @DisplayName("A un paciente suspendido o dado de baja no se le genera un código")
    void noHayCodigoParaUnPacienteInactivo() {
        var paciente = paciente();
        paciente.desactivar();
        when(pacienteRepository.findById(ID_PACIENTE)).thenReturn(Optional.of(paciente));

        assertThatThrownBy(() -> pacienteService.generarCodigoDeActivacion(ID_PACIENTE))
                .isInstanceOf(ValidacionException.class)
                .hasMessage("El paciente está suspendido o dado de baja");
        assertThat(paciente.getCodigoActivacion()).isNull();
    }

    // ----- Activar la cuenta web con el código (BUG-11) -----
    // La ficha guarda la huella «huella-del-codigo», y el cifrado simulado dice que es la de CODIGO.

    @Test
    @DisplayName("Con el DNI y el código correctos se crea la cuenta del paciente, con el correo de su ficha")
    void activaLaCuenta() {
        var paciente = pacienteConCodigoQueVence(AHORA.plusDays(7));
        when(pacienteRepository.findByDocumento(DNI)).thenReturn(Optional.of(paciente));
        when(passwordEncoder.matches(CODIGO, "huella-del-codigo")).thenReturn(true);
        when(passwordEncoder.encode(CONTRASENIA)).thenReturn("huella-de-la-contrasenia");

        var cuenta = pacienteService.activarCuenta(new DatosActivarCuenta(DNI, "K7MX-3QPA", CONTRASENIA));

        assertThat(cuenta.correo()).isEqualTo(CORREO_PACIENTE);
        var guardada = ArgumentCaptor.forClass(Usuario.class);
        verify(usuarioRepository).save(guardada.capture());
        assertThat(guardada.getValue().getUsername()).isEqualTo(CORREO_PACIENTE);
        assertThat(guardada.getValue().getPassword()).isEqualTo("huella-de-la-contrasenia");
        assertThat(guardada.getValue().getRol()).isEqualTo(Rol.PACIENTE);
        assertThat(guardada.getValue().getPaciente()).isSameAs(paciente);
        // El código sirve una sola vez: se borra de la ficha.
        assertThat(paciente.getCodigoActivacion()).isNull();
        assertThat(paciente.getCodigoActivacionVence()).isNull();
    }

    @ParameterizedTest(name = "«{0}»")
    @ValueSource(strings = {"k7mx-3qpa", "K7MX 3QPA", "k7mx3qpa", " K7MX-3QPA "})
    @DisplayName("El código vale igual en minúsculas, con espacios o sin guion")
    void elCodigoSeEscribeComoSea(String escrito) {
        var paciente = pacienteConCodigoQueVence(AHORA.plusDays(7));
        when(pacienteRepository.findByDocumento(DNI)).thenReturn(Optional.of(paciente));
        when(passwordEncoder.matches(CODIGO, "huella-del-codigo")).thenReturn(true);

        pacienteService.activarCuenta(new DatosActivarCuenta(DNI, escrito, CONTRASENIA));

        verify(usuarioRepository).save(any(Usuario.class));
    }

    @Test
    @DisplayName("Con un código equivocado no se crea la cuenta, y el código sigue sirviendo")
    void codigoEquivocado() {
        var paciente = pacienteConCodigoQueVence(AHORA.plusDays(7));
        when(pacienteRepository.findByDocumento(DNI)).thenReturn(Optional.of(paciente));
        when(passwordEncoder.matches("ABCDEFGH", "huella-del-codigo")).thenReturn(false);

        assertThatThrownBy(() -> pacienteService.activarCuenta(new DatosActivarCuenta(DNI, "ABCD-EFGH", CONTRASENIA)))
                .isInstanceOf(CodigoDeActivacionInvalidoException.class)
                .hasMessage(CODIGO_INVALIDO);
        verify(usuarioRepository, never()).save(any());
        assertThat(paciente.getCodigoActivacion()).isEqualTo("huella-del-codigo");
    }

    @Test
    @DisplayName("Con un código vencido no se crea la cuenta: vence a las 10:00 y ya son las 10:00")
    void codigoVencido() {
        when(pacienteRepository.findByDocumento(DNI)).thenReturn(Optional.of(pacienteConCodigoQueVence(AHORA)));

        assertThatThrownBy(() -> pacienteService.activarCuenta(new DatosActivarCuenta(DNI, CODIGO, CONTRASENIA)))
                .isInstanceOf(CodigoDeActivacionInvalidoException.class)
                .hasMessage(CODIGO_INVALIDO);
        verify(usuarioRepository, never()).save(any());
    }

    @Test
    @DisplayName("Con un DNI que no tiene ficha no se crea ninguna cuenta, y el mensaje es el mismo")
    void dniSinFicha() {
        // A findByDocumento no se le prepara respuesta: Mockito devuelve Optional.empty(), o sea, no hay ficha.
        assertThatThrownBy(() -> pacienteService.activarCuenta(new DatosActivarCuenta(DNI, CODIGO, CONTRASENIA)))
                .isInstanceOf(CodigoDeActivacionInvalidoException.class)
                .hasMessage(CODIGO_INVALIDO);
        verify(usuarioRepository, never()).save(any());
    }

    @Test
    @DisplayName("Si recepción no le generó un código, o ya lo usó, no se crea la cuenta")
    void sinCodigo() {
        when(pacienteRepository.findByDocumento(DNI)).thenReturn(Optional.of(paciente()));

        assertThatThrownBy(() -> pacienteService.activarCuenta(new DatosActivarCuenta(DNI, CODIGO, CONTRASENIA)))
                .isInstanceOf(CodigoDeActivacionInvalidoException.class)
                .hasMessage(CODIGO_INVALIDO);
        verifyNoInteractions(passwordEncoder);
    }

    @ParameterizedTest(name = "«{0}»")
    @ValueSource(strings = {"K7MX3QP", "K7MX-3QPA9", "K7MX-3QP0", "K7MX-3QPÑ"})
    @DisplayName("Lo que no tiene la forma de un código ni se compara con su huella")
    void sinFormaDeCodigo(String escrito) {
        var paciente = pacienteConCodigoQueVence(AHORA.plusDays(7));
        when(pacienteRepository.findByDocumento(DNI)).thenReturn(Optional.of(paciente));

        assertThatThrownBy(() -> pacienteService.activarCuenta(new DatosActivarCuenta(DNI, escrito, CONTRASENIA)))
                .isInstanceOf(CodigoDeActivacionInvalidoException.class);
        verifyNoInteractions(passwordEncoder);
    }

    @Test
    @DisplayName("Si la ficha está suspendida o dada de baja no se crea la cuenta, aunque el código sea correcto")
    void fichaInactiva() {
        var paciente = pacienteConCodigoQueVence(AHORA.plusDays(7));
        paciente.desactivar();
        when(pacienteRepository.findByDocumento(DNI)).thenReturn(Optional.of(paciente));
        when(passwordEncoder.matches(CODIGO, "huella-del-codigo")).thenReturn(true);

        assertThatThrownBy(() -> pacienteService.activarCuenta(new DatosActivarCuenta(DNI, CODIGO, CONTRASENIA)))
                .isInstanceOf(ValidacionException.class)
                .isNotInstanceOf(CodigoDeActivacionInvalidoException.class)
                .hasMessage("Tu ficha está suspendida o dada de baja: consulta en recepción");
        verify(usuarioRepository, never()).save(any());
    }

    @Test
    @DisplayName("Si otra cuenta ya usa el correo de la ficha no se crea la cuenta, aunque el código sea correcto")
    void correoDeLaFichaYaUsado() {
        var paciente = pacienteConCodigoQueVence(AHORA.plusDays(7));
        when(pacienteRepository.findByDocumento(DNI)).thenReturn(Optional.of(paciente));
        when(passwordEncoder.matches(CODIGO, "huella-del-codigo")).thenReturn(true);
        when(usuarioRepository.existsByCorreo(CORREO_PACIENTE)).thenReturn(true);

        assertThatThrownBy(() -> pacienteService.activarCuenta(new DatosActivarCuenta(DNI, CODIGO, CONTRASENIA)))
                .isInstanceOf(ValidacionException.class)
                .isNotInstanceOf(CodigoDeActivacionInvalidoException.class)
                .hasMessage("El correo de tu ficha ya lo usa otra cuenta: consulta en recepción");
        verify(usuarioRepository, never()).save(any());
    }

    // ----- El registro web cuando el correo o el DNI ya tienen ficha (BUG-11) -----

    @Test
    @DisplayName("Si el registro web usa el correo de un paciente de mostrador, el mensaje dice cómo activar su cuenta")
    void registroConElCorreoDeUnPacienteDeMostrador() {
        when(pacienteRepository.existsByEmail(CORREO_PACIENTE)).thenReturn(true);

        assertThatThrownBy(() -> pacienteService.registrar(registroWeb()))
                .isInstanceOf(ValidacionException.class)
                .hasMessage("Ya hay un paciente con ese correo: si te registraron en recepción, pide ahí tu código "
                        + "para activar tu cuenta web");
    }

    @Test
    @DisplayName("Si el registro web usa el DNI de otro paciente, el mensaje dice cómo entrar o activar la cuenta")
    void registroConElDniDeOtroPaciente() {
        when(pacienteRepository.existsByDocumento(DNI)).thenReturn(true);

        assertThatThrownBy(() -> pacienteService.registrar(registroWeb()))
                .isInstanceOf(ValidacionException.class)
                .hasMessage("Ya hay un paciente con ese DNI: si ya tienes cuenta, inicia sesión; si te registraron "
                        + "en recepción, pide ahí tu código para activar tu cuenta web");
    }

    @Test
    @DisplayName("La lista de recepción dice qué pacientes ya tienen cuenta web, con una sola consulta por página")
    void laListaDiceQuienTieneCuentaWeb() {
        var conCuenta = paciente();
        var deMostrador = new Paciente(3L, "Ana Ruiz", true, "ana@ejemplo.com", null, null, null, null, null, null);
        var pagina = PageRequest.of(0, 10);
        when(pacienteRepository.findAllByActivoTrue(pagina))
                .thenReturn(new PageImpl<>(List.of(conCuenta, deMostrador), pagina, 2));
        when(usuarioRepository.idsDePacientesConCuenta(List.of(ID_PACIENTE, 3L))).thenReturn(Set.of(ID_PACIENTE));

        var lista = pacienteService.listar(null, pagina);

        assertThat(lista.getContent())
                .extracting(DatosListaPaciente::id, DatosListaPaciente::tieneCuentaWeb)
                .containsExactly(tuple(ID_PACIENTE, true), tuple(3L, false));
    }

    @Test
    @DisplayName("Si la página de la lista viene vacía, no se buscan cuentas")
    void laListaVacia() {
        var pagina = PageRequest.of(0, 10);
        when(pacienteRepository.findAllByActivoTrue(pagina)).thenReturn(Page.empty(pagina));

        assertThat(pacienteService.listar(null, pagina)).isEmpty();
        verifyNoInteractions(usuarioRepository);
    }

    // ----- La búsqueda de recepción (docs/adr/0018) -----
    // Aquí se prueba qué consulta elige el servicio. Que las tildes no importen y que % y _ no sean comodines lo
    // prueba BuscarPacientesConMySQLTest, contra un MySQL de verdad.

    @ParameterizedTest(name = "«{0}»")
    @NullSource
    @ValueSource(strings = {"", "   "})
    @DisplayName("Sin texto para buscar, la lista trae a todos los pacientes activos")
    void sinTextoListaATodos(String buscar) {
        var pagina = PageRequest.of(0, 10);
        when(pacienteRepository.findAllByActivoTrue(pagina)).thenReturn(Page.empty(pagina));

        assertThat(pacienteService.listar(buscar, pagina)).isEmpty();
    }

    @Test
    @DisplayName("Con solo números busca el comienzo del DNI, y cada paciente de la lista trae su DNI")
    void conNumerosBuscaElDni() {
        var pagina = PageRequest.of(0, 10);
        when(pacienteRepository.findAllByActivoTrueAndDocumentoStartingWith("2000", pagina))
                .thenReturn(new PageImpl<>(List.of(pacienteConDatos()), pagina, 1));
        when(usuarioRepository.idsDePacientesConCuenta(List.of(ID_PACIENTE))).thenReturn(Set.of());

        var lista = pacienteService.listar(" 2000 ", pagina);

        assertThat(lista.getContent())
                .extracting(DatosListaPaciente::nombre, DatosListaPaciente::documento)
                .containsExactly(tuple("Luis Pérez", DNI));
    }

    @ParameterizedTest(name = "«{0}»")
    @ValueSource(strings = {"pere", " Pérez ", "Luis 20"})
    @DisplayName("Con letras busca una parte del nombre, sin los espacios de los extremos")
    void conLetrasBuscaElNombre(String buscar) {
        var pagina = PageRequest.of(0, 10);
        when(pacienteRepository.findAllByActivoTrueAndNombreContainingIgnoreCase(buscar.strip(), pagina))
                .thenReturn(Page.empty(pagina));

        assertThat(pacienteService.listar(buscar, pagina)).isEmpty();
        verify(pacienteRepository, never()).findAllByActivoTrueAndDocumentoStartingWith(anyString(), any());
    }

    @Test
    @DisplayName("Recepción corrige el correo de un paciente que todavía no tiene cuenta web")
    void corrigeElCorreoDeUnPacienteSinCuenta() {
        var paciente = paciente();
        when(pacienteRepository.findById(ID_PACIENTE)).thenReturn(Optional.of(paciente));

        var detalle = corregirCorreo();

        assertThat(paciente.getEmail()).isEqualTo(CORREO_CORREGIDO);
        assertThat(detalle.email()).isEqualTo(CORREO_CORREGIDO);
    }

    @Test
    @DisplayName("El correo de un paciente con cuenta web no se cambia desde recepción")
    void noCorrigeElCorreoDeUnPacienteConCuenta() {
        var paciente = paciente();
        when(pacienteRepository.findById(ID_PACIENTE)).thenReturn(Optional.of(paciente));
        when(usuarioRepository.existsByPacienteId(ID_PACIENTE)).thenReturn(true);

        assertThatThrownBy(() -> corregirCorreo())
                .isInstanceOf(ValidacionException.class)
                .hasMessage("Este paciente ya tiene cuenta web: su correo no se cambia desde recepción");
        assertThat(paciente.getEmail()).isEqualTo(CORREO_PACIENTE);
    }

    @Test
    @DisplayName("No se corrige a un correo que ya tiene otro paciente")
    void noCorrigeAlCorreoDeOtroPaciente() {
        var paciente = paciente();
        when(pacienteRepository.findById(ID_PACIENTE)).thenReturn(Optional.of(paciente));
        when(pacienteRepository.existsByEmailAndIdNot(CORREO_CORREGIDO, ID_PACIENTE)).thenReturn(true);

        assertThatThrownBy(() -> corregirCorreo())
                .isInstanceOf(ValidacionException.class)
                .hasMessage("Ya existe un paciente con ese correo");
        assertThat(paciente.getEmail()).isEqualTo(CORREO_PACIENTE);
    }

    @Test
    @DisplayName("No se corrige a un correo que ya usa otra cuenta: la del paciente lo usará al activarse")
    void noCorrigeAlCorreoDeOtraCuenta() {
        var paciente = paciente();
        when(pacienteRepository.findById(ID_PACIENTE)).thenReturn(Optional.of(paciente));
        when(usuarioRepository.existsByCorreo(CORREO_CORREGIDO)).thenReturn(true);

        assertThatThrownBy(() -> corregirCorreo())
                .isInstanceOf(ValidacionException.class)
                .hasMessage("Ese correo ya lo usa otra cuenta");
        assertThat(paciente.getEmail()).isEqualTo(CORREO_PACIENTE);
    }

    // Recepción corrige el correo de la ficha de las pruebas.
    private DatosDetallePaciente corregirCorreo() {
        return pacienteService.corregirCorreo(ID_PACIENTE, new DatosCorregirCorreo(CORREO_CORREGIDO));
    }

    // ----- «Mi perfil»: el paciente ve y corrige su ficha (docs/adr/0017) -----

    @Test
    @DisplayName("El paciente ve su propia ficha: la de la cuenta con la que inició sesión")
    void veSuFicha() {
        var paciente = pacienteConDatos();
        when(pacienteRepository.findById(ID_PACIENTE)).thenReturn(Optional.of(paciente));

        var ficha = pacienteService.miPerfil(cuentaDe(paciente, EstadoUsuario.ACTIVO));

        assertThat(ficha.id()).isEqualTo(ID_PACIENTE);
        assertThat(ficha.nombre()).isEqualTo("Luis Pérez");
        assertThat(ficha.documento()).isEqualTo(DNI);
        assertThat(ficha.direccion().getBarrio()).isEqualTo("Miraflores");
    }

    @Test
    @DisplayName("Una cuenta sin ficha de paciente no tiene «Mi perfil» de paciente")
    void sinFichaNoHayPerfil() {
        assertThatThrownBy(() -> pacienteService.miPerfil(administrador()))
                .isInstanceOf(ValidacionException.class)
                .hasMessage("El usuario autenticado no está vinculado a un paciente");
        verifyNoInteractions(pacienteRepository);
    }

    @Test
    @DisplayName("Un paciente suspendido o dado de baja no ve su ficha")
    void unPacienteInactivoNoVeSuFicha() {
        var paciente = pacienteConDatos();
        paciente.desactivar();
        when(pacienteRepository.findById(ID_PACIENTE)).thenReturn(Optional.of(paciente));

        assertThatThrownBy(() -> pacienteService.miPerfil(cuentaDe(paciente, EstadoUsuario.ACTIVO)))
                .isInstanceOf(ValidacionException.class)
                .hasMessage("El paciente está suspendido o dado de baja");
    }

    @Test
    @DisplayName("El paciente corrige su teléfono y su dirección, y su nombre y su DNI no cambian")
    void corrigeSuTelefonoYSuDireccion() {
        var paciente = pacienteConDatos();
        when(pacienteRepository.findById(ID_PACIENTE)).thenReturn(Optional.of(paciente));
        var mudanza = new DatosDireccion("Jr. Mercaderes", "210", "", "Cercado", "Arequipa", "04001", "Arequipa");

        var ficha = pacienteService.actualizarPerfil(new DatosActualizarPaciente("912345678", mudanza),
                cuentaDe(paciente, EstadoUsuario.ACTIVO));

        assertThat(ficha.telefono()).isEqualTo("912345678");
        assertThat(ficha.direccion())
                .extracting(Direccion::getCalle, Direccion::getNumero, Direccion::getBarrio, Direccion::getCiudad)
                .containsExactly("Jr. Mercaderes", "210", "Cercado", "Arequipa");
        assertThat(ficha.nombre()).isEqualTo("Luis Pérez");
        assertThat(ficha.documento()).isEqualTo(DNI);
    }

    @Test
    @DisplayName("Lo que llega en null se queda como estaba: sin dirección, solo cambia el teléfono")
    void soloElTelefono() {
        var paciente = pacienteConDatos();
        when(pacienteRepository.findById(ID_PACIENTE)).thenReturn(Optional.of(paciente));

        pacienteService.actualizarPerfil(new DatosActualizarPaciente("912345678", null),
                cuentaDe(paciente, EstadoUsuario.ACTIVO));

        assertThat(paciente.getTelefono()).isEqualTo("912345678");
        assertThat(paciente.getDireccion().getCalle()).isEqualTo("Av. Arequipa");
    }

    // ----- La fecha de nacimiento que completa quien se registró antes de que se pidiera (docs/adr/0019) -----

    @Test
    @DisplayName("Un paciente sin fecha de nacimiento la completa desde «Mi perfil»")
    void completaSuFechaDeNacimiento() {
        var paciente = pacienteConDatos();
        when(pacienteRepository.findById(ID_PACIENTE)).thenReturn(Optional.of(paciente));

        var ficha = pacienteService.completarFechaDeNacimiento(
                new DatosFechaDeNacimiento(LocalDate.of(1990, 3, 12)), cuentaDe(paciente, EstadoUsuario.ACTIVO));

        assertThat(ficha.fechaNacimiento()).isEqualTo(LocalDate.of(1990, 3, 12));
        assertThat(paciente.getFechaNacimiento()).isEqualTo(LocalDate.of(1990, 3, 12));
    }

    @Test
    @DisplayName("Con la fecha de nacimiento ya registrada, no la cambia por otra")
    void noCambiaUnaFechaYaRegistrada() {
        var paciente = pacienteConDatos();
        paciente.completarFechaDeNacimiento(LocalDate.of(1990, 3, 12));
        when(pacienteRepository.findById(ID_PACIENTE)).thenReturn(Optional.of(paciente));

        assertThatThrownBy(() -> pacienteService.completarFechaDeNacimiento(
                new DatosFechaDeNacimiento(LocalDate.of(1991, 3, 12)), cuentaDe(paciente, EstadoUsuario.ACTIVO)))
                .isInstanceOf(ValidacionException.class)
                .hasMessage("Tu fecha de nacimiento ya está registrada");
        assertThat(paciente.getFechaNacimiento()).isEqualTo(LocalDate.of(1990, 3, 12));
    }

    // Una ficha activa, con su correo y sin código de activación.
    private static Paciente paciente() {
        return new Paciente(ID_PACIENTE, "Luis Pérez", true, CORREO_PACIENTE, null, null, null, null, null, null);
    }

    // La misma ficha, con teléfono, DNI y dirección, para «Mi perfil».
    private static Paciente pacienteConDatos() {
        var direccion = new Direccion("Av. Arequipa", "1200", null, "Miraflores", "Lima", "15074", "Lima");
        return new Paciente(ID_PACIENTE, "Luis Pérez", true, CORREO_PACIENTE, "987654321", DNI, direccion, null, null,
                null);
    }

    // Una ficha activa con un código que vence a esa hora. Su huella es «huella-del-codigo».
    private static Paciente pacienteConCodigoQueVence(LocalDateTime vence) {
        var paciente = paciente();
        paciente.guardarCodigoDeActivacion("huella-del-codigo", vence);
        return paciente;
    }

    // Un registro web con el correo y el DNI de las pruebas. Sin dirección: estas pruebas terminan antes de usarla.
    private static DatosRegistroPaciente registroWeb() {
        return new DatosRegistroPaciente("Luis Pérez", CORREO_PACIENTE, "987654321", DNI, null, null, CONTRASENIA);
    }

    private static Usuario cuentaDe(Paciente paciente, EstadoUsuario estado) {
        return new Usuario(11L, CORREO_PACIENTE, "sin-uso", Rol.PACIENTE, paciente, null, estado);
    }

    private static Usuario administrador() {
        return new Usuario("admin@ejemplo.com", "sin-uso", Rol.ADMINISTRADOR);
    }
}
