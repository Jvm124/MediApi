import type { Especialidad } from '@/types/medico.types';

// NO_ASISTIO: el paciente no vino, y el médico lo marcó (docs/adr/0020).
export type EstadoConsulta = 'PROGRAMADA' | 'CANCELADA' | 'ATENDIDA' | 'NO_ASISTIO';

// Por qué se cancela una consulta: MotivoCancelamiento del backend. «El médico canceló» no lo elige nadie: lo ponen
// la aprobación de un pedido del médico (docs/adr/0021) y la baja del médico.
export type MotivoCancelamiento = 'PACIENTE_DESISTIO' | 'MEDICO_CANCELO' | 'OTROS';

// Vista del PACIENTE: le importa quién es su médico.
export interface Appointment {
    id: number;
    idMedico: number;
    medicoNombre: string;
    especialidad: Especialidad;
    idPaciente: number;
    fecha: string;                 // ISO LocalDateTime, "2026-08-10T10:00:00"
    estado: EstadoConsulta;
}

// Lo que «Reservar cita» le deja a «Mis citas» al navegar (el state de la navegación), para que diga qué cita se
// reservó (hallazgo 15 de la prueba con Docker).
export interface EstadoAlReservar {
    reservada: Appointment;
}

// Vista del MÉDICO: le importa a qué paciente atiende.
// Ajusta los nombres de campo a los de tu DTO real (DatosDetalleConsultaMedico).
export interface MedicoAppointment {
    id: number;
    idPaciente: number;
    pacienteNombre: string;
    // Los años cumplidos del paciente hoy, o null si no se sabe su fecha de nacimiento (docs/adr/0019).
    pacienteEdad: number | null;
    idMedico: number;
    fecha: string;
    estado: EstadoConsulta;
    // El último pedido de cancelación del médico para esta consulta, o null si no pidió ninguno (docs/adr/0021).
    cancelacion: CancelacionPedida | null;
}

// Cómo va un pedido de cancelación del médico: espera respuesta, o un administrador lo aprobó o lo rechazó
// (docs/adr/0021).
export type EstadoSolicitudDeCancelacion = 'PENDIENTE' | 'APROBADA' | 'RECHAZADA';

// Lo que ve el médico de su pedido de cancelación (DatosCancelacionPedida).
export interface CancelacionPedida {
    estado: EstadoSolicitudDeCancelacion;
    motivo: string;
    respuesta: string | null; // por qué no se aprobó
}

export interface NewAppointmentRequest {
    idMedico: number;
    fecha: string;
    // Solo cuando reserva recepción. El paciente no lo manda: el backend usa su propia ficha.
    idPaciente?: number;
}

export interface NewsItem {
    id: number;
    titulo: string;
    imagen: string;
    descripcion?: string;
    url?: string;
}
