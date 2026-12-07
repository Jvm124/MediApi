package com.voll.api.domain.paciente;

import jakarta.validation.constraints.NotNull;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.Optional;

public interface PacienteRepository extends JpaRepository<Paciente, Long> {

    Page<Paciente> findAllByActivoTrue(Pageable paginacion);

    @Query("select p.activo from Paciente p where p.id = :idPaciente")
    boolean findActivoById(@NotNull Long idPaciente);

    boolean existsByDocumento(String documento);

    Optional<Paciente> findByDocumento(String documento);

    boolean existsByEmail(String email);

    // Si otro paciente, no este, ya usa ese correo.
    boolean existsByEmailAndIdNot(String email, Long id);
}
