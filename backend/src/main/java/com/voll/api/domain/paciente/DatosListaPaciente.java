package com.voll.api.domain.paciente;

// Un paciente de la lista de recepción (GET /pacientes). tieneCuentaWeb dice si ya puede entrar a la web: si no, es
// un paciente de mostrador, y recepción le puede dar el código para activar su cuenta (BUG-11).
public record DatosListaPaciente(
        Long id,
        String nombre,
        String email,
        String telefono,
        boolean tieneCuentaWeb
) {
    public DatosListaPaciente(Paciente paciente, boolean tieneCuentaWeb) {
        this(paciente.getId(), paciente.getNombre(), paciente.getEmail(), paciente.getTelefono(), tieneCuentaWeb);
    }
}
