-- El médico ya no cancela sus consultas directo (docs/adr/0021): pide la cancelación con su motivo, y un administrador
-- la aprueba o la rechaza. Cada solicitud queda guardada, con quién la pidió, por qué y cuándo, y quién respondió,
-- cuándo y, si la rechazó, por qué. Las fechas van en hora de Lima, como el resto de la base.
-- estado es PENDIENTE, APROBADA o RECHAZADA. Las columnas de la respuesta valen NULL mientras está PENDIENTE.
-- consulta_pendiente vale consulta_id mientras la solicitud está PENDIENTE, y NULL cuando se responde. Como en V9, una
-- regla UNIQUE no compara los NULL: una consulta tiene a lo más una solicitud pendiente, y las respondidas no cuentan.
CREATE TABLE solicitudes_cancelacion (
    id BIGINT NOT NULL AUTO_INCREMENT,
    consulta_id BIGINT NOT NULL,
    motivo VARCHAR(500) NOT NULL,
    estado VARCHAR(20) NOT NULL,
    pedida_por BIGINT NOT NULL,
    pedida_en DATETIME NOT NULL,
    respondida_por BIGINT,
    respondida_en DATETIME,
    respuesta VARCHAR(500),
    consulta_pendiente BIGINT
        GENERATED ALWAYS AS (CASE WHEN estado = 'PENDIENTE' THEN consulta_id END) STORED,

    PRIMARY KEY (id),
    CONSTRAINT fk_solicitudes_cancelacion_consulta_id FOREIGN KEY (consulta_id) REFERENCES consultas(id),
    CONSTRAINT fk_solicitudes_cancelacion_pedida_por FOREIGN KEY (pedida_por) REFERENCES usuarios(id),
    CONSTRAINT fk_solicitudes_cancelacion_respondida_por FOREIGN KEY (respondida_por) REFERENCES usuarios(id),
    CONSTRAINT uk_solicitudes_cancelacion_una_pendiente UNIQUE (consulta_pendiente)
);
