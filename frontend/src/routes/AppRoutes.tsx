import { Routes, Route } from 'react-router-dom';
import LandingPage from '@/pages/LandingPage';
import LoginPage from '@/pages/LoginPage';
import RegisterPage from '@/pages/RegisterPage';
import ActivarCuentaPage from '@/pages/ActivarCuentaPage';
import TermsPage from '@/pages/TermsPage';
import DashboardPage from '@/pages/DashboardPage';
import PacientePerfilPage from '@/pages/PacientePerfilPage';
import MedicoDashboardPage from '@/pages/MedicoDashboardPage';
import AdminDashboardPage from '@/pages/AdminDashboardPage';
import UnauthorizedPage from '@/pages/UnauthorizedPage';
import NotFoundPage from '@/pages/NotFoundPage';
import ProtectedRoute from './ProtectedRoute';
import SoloSinSesion from './SoloSinSesion';
import ReservarCitaPage from '@/pages/ReservarCitaPage';
import AdminMedicosPage from '@/pages/AdminMedicosPage';
import AdminMedicoEditarPage from '@/pages/AdminMedicoEditarPage';
import AdminCancelacionesPage from '@/pages/AdminCancelacionesPage';
import MedicoPerfilPage from "@/pages/MedicoPerfilPage.tsx";
import RecepcionPage from '@/pages/RecepcionPage';
import RecepcionReservarPage from '@/pages/RecepcionReservarPage';
import RecepcionConsultasPage from '@/pages/RecepcionConsultasPage';

const AppRoutes = () => {
    return (
        <Routes>
            {/* Rutas públicas: cualquiera entra */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/no-autorizado" element={<UnauthorizedPage />} />
            {/* Activar la cuenta inicia sesión y después muestra con qué correo se entra. Dentro de SoloSinSesion,
                esa pantalla se saltaría: por eso va aparte. */}
            <Route path="/activar-cuenta" element={<ActivarCuentaPage />} />

            {/* Para entrar o registrarse: quien ya tiene sesión va a su panel */}
            <Route element={<SoloSinSesion />}>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
            </Route>

            {/* Solo PACIENTE */}
            <Route element={<ProtectedRoute allowedRoles={['PACIENTE']} />}>
                <Route path="/paciente" element={<DashboardPage />} />
                <Route path="/paciente/perfil" element={<PacientePerfilPage />} />
                <Route path="/reservar" element={<ReservarCitaPage />} />
            </Route>

            {/* Solo MEDICO */}
            <Route element={<ProtectedRoute allowedRoles={['MEDICO']} />}>
                <Route path="/medico" element={<MedicoDashboardPage />} />
                <Route path="/medico/perfil" element={<MedicoPerfilPage />} />
            </Route>

            {/* Solo ADMIN */}
            <Route element={<ProtectedRoute allowedRoles={['ADMINISTRADOR']} />}>
                <Route path="/admin" element={<AdminDashboardPage />} />
                <Route path="/admin/medicos" element={<AdminMedicosPage />} />
                <Route path="/admin/medicos/:idMedico" element={<AdminMedicoEditarPage />} />
                <Route path="/admin/cancelaciones" element={<AdminCancelacionesPage />} />
            </Route>

            {/* Solo RECEPCIONISTA */}
            <Route element={<ProtectedRoute allowedRoles={['RECEPCIONISTA']} />}>
                <Route path="/recepcion" element={<RecepcionPage />} />
                <Route path="/recepcion/reservar/:idPaciente" element={<RecepcionReservarPage />} />
                <Route path="/recepcion/consultas/:idPaciente" element={<RecepcionConsultasPage />} />
            </Route>

            {/* Cualquier otra URL → 404 */}
            <Route path="*" element={<NotFoundPage />} />
        </Routes>
    );
};

export default AppRoutes;
