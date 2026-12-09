import { Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';
import { ProtectedRoute } from './components/layout/ProtectedRoute';
import { ActivityNotesPage } from './pages/ActivityNotesPage';
import { AttendancePage } from './pages/AttendancePage';
import { CalendarPage } from './pages/CalendarPage';
import { DailyJournalPage } from './pages/DailyJournalPage';
import { DashboardPage } from './pages/DashboardPage';
import { DocumentsPage } from './pages/DocumentsPage';
import { LoginPage } from './pages/LoginPage';
import { ProfilePage } from './pages/ProfilePage';
import { RegisterPage } from './pages/RegisterPage';
import { SettingsPage } from './pages/SettingsPage';
import { WorkHistoryPage } from './pages/WorkHistoryPage';

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/jurnal" element={<DailyJournalPage />} />
        <Route path="/kehadiran" element={<AttendancePage />} />
        <Route path="/catatan-kegiatan" element={<ActivityNotesPage />} />
        <Route path="/dokumen" element={<DocumentsPage />} />
        <Route path="/profil" element={<ProfilePage />} />
        <Route path="/kalender" element={<CalendarPage />} />
        <Route path="/riwayat-pekerjaan" element={<WorkHistoryPage />} />
        <Route path="/pengaturan" element={<SettingsPage />} />
      </Route>

      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

export default App;
