import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import Layout from './components/Layout.jsx';
import CustomerEmergency from './pages/CustomerEmergency.jsx';
import MechanicDashboard from './pages/MechanicDashboard.jsx';
import AdminMonitoring from './pages/AdminMonitoring.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';

function AppContent() {
  const { user } = useAuth();

  // Read initial page from URL or default to 'customer'
  const [activePage, setActivePage] = useState(() => {
    const path = window.location.pathname;
    if (path.includes('mechanic')) return 'mechanic';
    if (path.includes('admin') || path.includes('monitoring')) return 'admin';
    if (path.includes('login')) return 'login';
    if (path.includes('register')) return 'register';
    const params = new URLSearchParams(window.location.search);
    const p = params.get('page');
    if (p && ['customer', 'mechanic', 'admin', 'login', 'register'].includes(p)) {
      return p;
    }
    return 'customer';
  });

  // Sync active page with URL history
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    params.set('page', activePage);
    const newRelativePathQuery = `${window.location.pathname}?${params.toString()}`;
    window.history.replaceState(null, '', newRelativePathQuery);
  }, [activePage]);

  const renderCurrentPage = () => {
    switch (activePage) {
      case 'customer':
        return <CustomerEmergency setActivePage={setActivePage} />;
      case 'mechanic':
        return <MechanicDashboard setActivePage={setActivePage} />;
      case 'admin':
        return <AdminMonitoring setActivePage={setActivePage} />;
      case 'login':
        return <Login setActivePage={setActivePage} />;
      case 'register':
        return <Register setActivePage={setActivePage} />;
      default:
        return <CustomerEmergency setActivePage={setActivePage} />;
    }
  };

  return (
    <Layout activePage={activePage} setActivePage={setActivePage}>
      {renderCurrentPage()}
    </Layout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
