-- La fecha de nacimiento del paciente (docs/adr/0019). Se pide al registrarse, en la web y en el mostrador, y es
-- obligatoria. Se guarda la fecha y no la edad: la edad se calcula cada vez, así que sube sola en cada cumpleaños.
-- Vale NULL para los pacientes que se registraron antes de esta migración: cada uno la completa una vez, desde
-- «Mi perfil».
ALTER TABLE pacientes
    ADD COLUMN fecha_nacimiento DATE;
