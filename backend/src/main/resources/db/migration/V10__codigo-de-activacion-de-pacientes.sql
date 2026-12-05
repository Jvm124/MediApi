-- BUG-11: un paciente dado de alta en recepción no tiene cuenta web, y el registro web rechaza su DNI porque ya existe.
-- Recepción, que lo ve en persona con su DNI, le da un código para que active su cuenta. Sirve una sola vez y vence.
-- codigo_activacion guarda la huella BCrypt del código, como usuarios.contrasenia: nunca el código.
-- codigo_activacion_vence dice hasta cuándo sirve, en hora de Lima.
-- Los dos valen NULL mientras recepción no le genere un código, y vuelven a NULL cuando el paciente lo usa.
ALTER TABLE pacientes
    ADD COLUMN codigo_activacion VARCHAR(100),
    ADD COLUMN codigo_activacion_vence DATETIME;
