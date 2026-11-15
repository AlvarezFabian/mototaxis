import React from 'react';
import { useApp } from './context/AppContext';
import AuthScreen from './components/auth/AuthScreen';
import Sidebar from './components/layout/Sidebar';
import Toast from './components/layout/Toast';
import ClientBanner from './components/client/ClientBanner';
import QuickServiceCards from './components/client/QuickServiceCards';
import DriverDirectory from './components/client/DriverDirectory';
import DriverHeader from './components/driver/DriverHeader';
import OpenOrdersFeed from './components/driver/OpenOrdersFeed';
import RoutesView from './components/driver/RoutesView';
import ProfileScreen from './components/profile/ProfileScreen';
import OrderModal from './components/modals/OrderModal';
import DriverApplyModal from './components/modals/DriverApplyModal';

export default function App() {
  const { currentUser, activeSection, activeView } = useApp();

  // Bloquea el acceso a las vistas internas si no existe una sesion activa
  if (!currentUser) {
    return (
      <>
        <AuthScreen />
        <Toast />
      </>
    );
  }

  const isClient = activeView === 'client';
  const isDriver = activeView === 'driver';

  const handleScrollToDirectory = () => {
    const directoryElement = document.getElementById('directory-section');
    if (directoryElement) {
      directoryElement.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row">
      <Sidebar />

      {/* Desplaza el contenido principal a la derecha en escritorio para respetar el ancho del sidebar */}
      <main className="flex-1 md:pl-64">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {activeSection === 'perfil' ? (
            <ProfileScreen />
          ) : (
            <>
              {isClient && (
                <>
                  {activeSection === 'inicio' && (
                    <div className="space-y-6">
                      <ClientBanner onScrollToDirectory={handleScrollToDirectory} />
                      <QuickServiceCards />
                      <DriverDirectory />
                    </div>
                  )}

                  {activeSection === 'solicitudes' && (
                    <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm">
                      <h2 className="text-xl font-bold text-slate-900 mb-2">
                        Mis Solicitudes
                      </h2>
                      <p className="text-sm text-slate-500">
                        Aqui se mostraran tus solicitudes activas y el historial de pedidos solicitados a la comunidad.
                      </p>
                    </div>
                  )}
                </>
              )}

              {isDriver && (
                <>
                  {activeSection === 'radar' && (
                    <div className="space-y-6">
                      <DriverHeader />
                      <OpenOrdersFeed />
                    </div>
                  )}

                  {activeSection === 'viajes' && (
                    <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm">
                      <h2 className="text-xl font-bold text-slate-900 mb-2">
                        Mis Viajes
                      </h2>
                      <p className="text-sm text-slate-500">
                        Gestion de servicios asignados, viajes en curso y registro de carreras completadas.
                      </p>
                    </div>
                  )}

                  {activeSection === 'rutas' && (
                    <div className="space-y-6">
                      <RoutesView />
                    </div>
                  )}

                  {activeSection === 'ganancias' && (
                    <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm">
                      <h2 className="text-xl font-bold text-slate-900 mb-2">
                        Ganancias y Reputacion
                      </h2>
                      <p className="text-sm text-slate-500">
                        Resumen de ingresos acumulados, estadisticas de servicios y calificacion otorgada por los clientes.
                      </p>
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </main>

      {isClient && <OrderModal />}
      {isDriver && <DriverApplyModal />}

      <Toast />
    </div>
  );
}