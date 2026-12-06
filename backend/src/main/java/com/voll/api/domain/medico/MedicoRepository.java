package com.voll.api.domain.medico;

import com.voll.api.domain.consulta.EstadoConsulta;
import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDateTime;
import java.util.List;

public interface MedicoRepository extends JpaRepository<Medico, Long> {

    Page<Medico> findAllByActivoTrue(Pageable paginacion);

    // Un médico está libre si no tiene una consulta con ese estado a esa hora. Al reservar se pasa
    // PROGRAMADA, porque una consulta cancelada ya no ocupa el horario (BUG-01).
    @Query("""
            SELECT m FROM Medico m
            WHERE m.activo = true
              AND m.especialidad = :especialidad
              AND m.id NOT IN (
                  SELECT c.medico.id FROM Consulta c
                  WHERE c.fecha = :fecha AND c.estado = :estado)
            ORDER BY rand()
            LIMIT 1
            """)
    Medico elegirMedicoAleatorioDisponibleEnLaFecha(Especialidad especialidad, @NotNull @Future LocalDateTime fecha, EstadoConsulta estado);

    @Query("select m.activo from Medico m where m.id = :idMedico")
    boolean findActivoById(Long idMedico);

    boolean existsByDocumento(String documento);
    List<Medico> findByActivoTrue();
}
