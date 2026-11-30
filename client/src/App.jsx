import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Navbar from './components/Common/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import { ThemeProvider } from './context/ThemeContext';

// Pages
import Login from './components/Auth/Login';
import Register from './components/Auth/Register';
import Dashboard from './components/StudentDashboard/Dashboard';
import CourseList from './components/CourseList/CourseList';
import AdminDashboard from './components/AdminPanel/AdminDashboard';
import AdminUserDetails from './components/AdminPanel/AdminUserDetails';
import Profile from './components/Profile/Profile';
import NotFound from './pages/NotFound';
import Unauthorized from './pages/Unauthorized';
import Landing from './pages/Landing';
import Attendance from './components/Attendance/Attendance';
import Calendar from './components/Calendar/Calendar';
import Notifications from './components/Notifications/Notifications';

const AppRoutes = () => {
  return (
    <AuthProvider>
      <AppLayout />
    </AuthProvider>
  );
};

const AppLayout = () => {
  const { isAuthenticated } = useAuth();

  return (
    <div className={isAuthenticated ? 'app-layout' : 'public-layout'}>
      {isAuthenticated && <Navbar />}
      <main className={isAuthenticated ? 'route-main' : 'public-main'}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/" element={<Landing />} />
          <Route
            path="/dashboard"
            element={<ProtectedRoute><Dashboard /></ProtectedRoute>}
          />
          <Route
            path="/attendance"
            element={<ProtectedRoute><Attendance /></ProtectedRoute>}
          />
          <Route
            path="/calendar"
            element={<ProtectedRoute><Calendar /></ProtectedRoute>}
          />
          <Route
            path="/notifications"
            element={<ProtectedRoute><Notifications /></ProtectedRoute>}
          />
          <Route
            path="/courses"
            element={<ProtectedRoute><CourseList /></ProtectedRoute>}
          />
          <Route
            path="/profile"
            element={<ProtectedRoute><Profile /></ProtectedRoute>}
          />
          <Route
            path="/admin"
            element={<ProtectedRoute requiredRole="admin"><AdminDashboard /></ProtectedRoute>}
          />
          <Route
            path="/admin/users/:userId"
            element={<ProtectedRoute requiredRole="admin"><AdminUserDetails /></ProtectedRoute>}
          />
          <Route path="/unauthorized" element={<Unauthorized />} />
          <Route path="/404" element={<NotFound />} />
          <Route path="*" element={<Navigate to="/404" replace />} />
        </Routes>
      </main>
    </div>
  );
};

function App() {
  return (
    <Router>
      <ThemeProvider>
        <AppRoutes />
      </ThemeProvider>
    </Router>
  );
}

export default App;
