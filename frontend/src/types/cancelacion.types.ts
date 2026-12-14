import type { EstadoConsulta, EstadoSolicitudDeCancelacion } from '@/types/appointment.types';
import type { Especialidad } from '@/types/medico.types';

// Un pedido de cancelación de un médico, como lo ve el administrador (DatosSolicitudDeCancelacion, docs/adr/0021).
export interface SolicitudDeCancelacion {
    id: number;
    idConsulta: number;
    fechaConsulta: string; // ISO LocalDateTime, sin zona: "2026-12-15T10:00:00"
    // Si ya no es PROGRAMADA (el paciente la canceló, por ejemplo), el pedido ya no se puede aprobar.
    estadoConsulta: EstadoConsulta;
    medicoNombre: string;
    especialidad: Especialidad;
    pacienteNombre: string;
    // Para avisarle al paciente si se aprueba: MediApi no envía correos.
    pacienteTelefono: string;
    motivo: string;
    estado: EstadoSolicitudDeCancelacion;
    pedidaEn: string;
    // El correo del administrador que respondió, cuándo y, si lo rechazó, por qué. Mientras espera, null.
    respondidaPor: string | null;
    respondidaEn: string | null;
    respuesta: string | null;
}
