package com.voll.api.domain.cancelacion;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

public interface SolicitudDeCancelacionRepository extends JpaRepository<SolicitudDeCancelacion, Long> {

    boolean existsByConsultaIdAndEstado(Long idConsulta, EstadoSolicitudDeCancelacion estado);

    // Con la consulta, su médico y su paciente en la misma consulta a la base, para que la lista no haga una más por
    // cada solicitud. De la más antigua a la más nueva: se responden en el orden en que llegaron.
    @Query("""
            SELECT s FROM SolicitudDeCancelacion s
            JOIN FETCH s.consulta c
            JOIN FETCH c.medico
            JOIN FETCH c.paciente
            WHERE s.estado = :estado
            ORDER BY s.pedidaEn ASC, s.id ASC
            """)
    List<SolicitudDeCancelacion> buscarConEstado(@Param("estado") EstadoSolicitudDeCancelacion estado);

    // Las ya respondidas, con quién respondió, de la última respuesta a la primera.
    @Query(value = """
            SELECT s FROM SolicitudDeCancelacion s
            JOIN FETCH s.consulta c
            JOIN FETCH c.medico
            JOIN FETCH c.paciente
            JOIN FETCH s.respondidaPor
            WHERE s.estado <> :pendiente
            ORDER BY s.respondidaEn DESC, s.id DESC
            """,
            countQuery = "SELECT COUNT(s) FROM SolicitudDeCancelacion s WHERE s.estado <> :pendiente")
    Page<SolicitudDeCancelacion> buscarRespondidas(@Param("pendiente") EstadoSolicitudDeCancelacion pendiente,
                                                   Pageable paginacion);

    // Las solicitudes de esas consultas, de la más antigua a la más nueva: la agenda del médico muestra la última.
    List<SolicitudDeCancelacion> findByConsultaIdInOrderByPedidaEnAscIdAsc(Collection<Long> idsDeConsultas);
}
