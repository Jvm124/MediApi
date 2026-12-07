package com.voll.api.domain.usuario;

import com.voll.api.domain.paciente.Paciente;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.Collection;
import java.util.Optional;
import java.util.Set;

public interface UsuarioRepository extends JpaRepository<Usuario, Long> {

    UserDetails findByCorreo(String correo);

    boolean existsByCorreo(String correo);

    boolean existsByRol(Rol rol);

    Optional<Usuario> findByPacienteId(Long idPaciente);

    boolean existsByPacienteId(Long idPaciente);

    // De estos pacientes, los que ya tienen cuenta web. Así la lista de recepción lo pregunta una sola vez por página,
    // y no una vez por paciente.
    @Query("select u.paciente.id from Usuario u where u.paciente.id in :idsDePacientes")
    Set<Long> idsDePacientesConCuenta(@Param("idsDePacientes") Collection<Long> idsDePacientes);

    Optional<Usuario> findByMedicoId(Long idMedico);
}
