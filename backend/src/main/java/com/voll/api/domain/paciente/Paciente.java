package com.voll.api.domain.paciente;

import com.voll.api.domain.ValidacionException;
import com.voll.api.domain.direccion.Direccion;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.Period;

@Table(name = "pacientes")
@Entity(name = "Paciente")
@Getter
@NoArgsConstructor
@AllArgsConstructor
@EqualsAndHashCode(of = "id")
public class Paciente {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String nombre;
    private Boolean activo;
    private String email;
    private String telefono;
    private String documento;

    @Embedded
    private Direccion direccion;

    // BUG-11: el código con el que un paciente de mostrador activa su cuenta web, y hasta cuándo sirve. Del código se
    // guarda su huella BCrypt, como de las contraseñas: nunca el código. Valen null si recepción no le generó uno.
    @Column(name = "codigo_activacion")
    private String codigoActivacion;
    @Column(name = "codigo_activacion_vence")
    private LocalDateTime codigoActivacionVence;

    // La fecha de nacimiento (V11, docs/adr/0019). Se guarda la fecha y no la edad: la edad se calcula con edadEn(),
    // así que sube sola en cada cumpleaños. Vale null si el paciente se registró antes de que se pidiera.
    @Column(name = "fecha_nacimiento")
    private LocalDate fechaNacimiento;

    // Auto-registro web (paciente crea su propia cuenta).
    public Paciente(DatosRegistroPaciente datos) {
        this.nombre = datos.nombre();
        this.activo = true;
        this.email = datos.email();
        this.telefono = datos.telefono();
        this.documento = datos.documento();
        this.fechaNacimiento = datos.fechaNacimiento();
        this.direccion = new Direccion(datos.direccion());
    }

    // Alta por mostrador (staff): sin cuenta web. El correo también es obligatorio (ADR 0007).
    public Paciente(DatosRegistroPacientePorStaff datos) {
        this.nombre = datos.nombre();
        this.activo = true;
        this.email = datos.email();
        this.telefono = datos.telefono();
        this.documento = datos.documento();
        this.fechaNacimiento = datos.fechaNacimiento();
        this.direccion = new Direccion(datos.direccion());
    }

    // Los años cumplidos a esa fecha, o null si no se sabe la fecha de nacimiento. Period cuenta años completos: el
    // día antes del cumpleaños todavía tiene los del año anterior.
    public Integer edadEn(LocalDate hoy) {
        return fechaNacimiento == null ? null : Period.between(fechaNacimiento, hoy).getYears();
    }

    // Un paciente registrado antes de V11 completa su fecha de nacimiento una vez, desde «Mi perfil». Después no la
    // cambia, como su nombre y su DNI (docs/adr/0017): los tres están en su DNI. Mandar la misma fecha otra vez no es
    // un error.
    public void completarFechaDeNacimiento(LocalDate fecha) {
        if (fechaNacimiento != null && !fechaNacimiento.equals(fecha)) {
            throw new ValidacionException("Tu fecha de nacimiento ya está registrada");
        }
        this.fechaNacimiento = fecha;
    }

    // El paciente corrige su teléfono y su dirección desde «Mi perfil» (docs/adr/0017).
    public void actualizarInformacionesPaciente(DatosActualizarPaciente datos) {
        if (datos.telefono() != null) {
            this.telefono = datos.telefono();
        }
        if (datos.direccion() != null) {
            this.direccion.actualizarDireccion(datos.direccion());
        }
    }

    // Recepción corrige el correo de un paciente que todavía no tiene cuenta web (docs/adr/0012).
    public void corregirEmail(String email) {
        this.email = email;
    }

    // Con la ficha activa, el paciente aparece en las listas y se le puede reservar. Si tiene cuenta, la ficha la
    // sigue: solo está activa si la cuenta está ACTIVA (BUG-05). Por eso la cambia Usuario.
    public void activar() {
        this.activo = true;
    }

    public void desactivar() {
        this.activo = false;
    }

    // Recepción le generó un código para activar su cuenta web (BUG-11). Reemplaza al anterior, que deja de servir.
    public void guardarCodigoDeActivacion(String huella, LocalDateTime vence) {
        this.codigoActivacion = huella;
        this.codigoActivacionVence = vence;
    }

    // Tiene un código para activar su cuenta web, y todavía no venció.
    public boolean tieneCodigoDeActivacionVigente(LocalDateTime ahora) {
        return codigoActivacion != null && ahora.isBefore(codigoActivacionVence);
    }

    // Ya activó su cuenta web: el código sirve una sola vez.
    public void borrarCodigoDeActivacion() {
        this.codigoActivacion = null;
        this.codigoActivacionVence = null;
    }
}
