package com.voll.api.domain.paciente;

// Un paciente de la lista de recepción (GET /pacientes). Lleva el DNI, que es lo que el paciente da en el mostrador
// (docs/adr/0018). tieneCuentaWeb dice si ya puede entrar a la web: si no, es un paciente de mostrador, y recepción
// le puede dar el código para activar su cuenta (BUG-11).
public record DatosListaPaciente(
        Long id,
        String nombre,
        String documento,
        String email,
        String telefono,
        boolean tieneCuentaWeb
) {
    public DatosListaPaciente(Paciente paciente, boolean tieneCuentaWeb) {
        this(paciente.getId(), paciente.getNombre(), paciente.getDocumento(), paciente.getEmail(),
                paciente.getTelefono(), tieneCuentaWeb);
    }
}
