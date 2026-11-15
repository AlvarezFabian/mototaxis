import React, { createContext, useContext, useState, useEffect } from 'react';

const AppContext = createContext();
const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';

const getDefaultSection = (role) => (role === 'driver' ? 'radar' : 'inicio');

export function AppProvider({ children }) {
  const [authToken, setAuthToken] = useState(() => localStorage.getItem('motored_token'));
  const [currentUser, setCurrentUser] = useState(() => {
    const savedUser = localStorage.getItem('motored_user');
    return savedUser ? JSON.parse(savedUser) : null;
  });

  // Define la vista principal automaticamente segun el rol autenticado
  const activeView = currentUser?.role === 'driver' ? 'driver' : 'client';

  // Gestiona la seccion activa de la interfaz segun el rol del usuario
  const [activeSection, setActiveSection] = useState(() => {
    const savedUser = localStorage.getItem('motored_user');
    const parsedUser = savedUser ? JSON.parse(savedUser) : null;
    return getDefaultSection(parsedUser?.role);
  });

  const [drivers, setDrivers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  // Solicitudes especificas creadas por el cliente autenticado con sus postulaciones
  const [clientOrders, setClientOrders] = useState([]);
  const [loadingClientOrders, setLoadingClientOrders] = useState(false);

  // Controla la orden seleccionada para trazar la ruta en mapa
  const [selectedRouteOrder, setSelectedRouteOrder] = useState(null);

  // Recupera el estado de disponibilidad guardado en la sesion local al iniciar
  const [driverOnline, setDriverOnline] = useState(() => {
    const savedUser = localStorage.getItem('motored_user');
    if (!savedUser) return true;
    const parsedUser = JSON.parse(savedUser);
    return parsedUser.isOnline ?? true;
  });
  const [isUpdatingDriverStatus, setIsUpdatingDriverStatus] = useState(false);

  const currentDriver = {
    name: currentUser?.fullName || 'Conductor',
    plate: currentUser?.plate || 'SIN-PLACA',
    phone: currentUser?.phone || '',
  };

  const [isOrderModalOpen, setIsOrderModalOpen] = useState(false);
  const [orderModalPreset, setOrderModalPreset] = useState('Carrera urbana');
  const [selectedDriverForDirect, setSelectedDriverForDirect] = useState(null);

  const [isApplyModalOpen, setIsApplyModalOpen] = useState(false);
  const [currentApplyingOrder, setCurrentApplyingOrder] = useState(null);

  const [toast, setToast] = useState({ visible: false, message: '' });

  const showToast = (message) => {
    setToast({ visible: true, message });
    setTimeout(() => {
      setToast({ visible: false, message: '' });
    }, 3500);
  };

  const openOrderRoute = (order) => {
    setSelectedRouteOrder(order);
    setActiveSection('rutas');
  };

  const clearSelectedRoute = () => {
    setSelectedRouteOrder(null);
    setActiveSection('radar');
  };

  const openProfile = () => setActiveSection('perfil');
  const closeProfile = () => setActiveSection(getDefaultSection(currentUser?.role));

  const saveSession = (token, user) => {
    localStorage.setItem('motored_token', token);
    localStorage.setItem('motored_user', JSON.stringify(user));
    setAuthToken(token);
    setCurrentUser(user);
    setActiveSection(getDefaultSection(user?.role));
    if (user.role === 'driver' && typeof user.isOnline === 'boolean') {
      setDriverOnline(user.isOnline);
    }
  };

  const logoutUser = () => {
    localStorage.removeItem('motored_token');
    localStorage.removeItem('motored_user');
    setAuthToken(null);
    setCurrentUser(null);
    setClientOrders([]);
    setActiveSection('inicio');
    showToast('Sesion cerrada correctamente.');
  };

  const loginUser = async (identifier, password) => {
    try {
      const response = await fetch(`${API_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password }),
      });

      const data = await response.json();
      if (!response.ok) {
        showToast(data.detail || 'Credenciales invalidas.');
        return false;
      }

      saveSession(data.accessToken, data.user);
      showToast(`Bienvenido, ${data.user.fullName}`);
      return true;
    } catch (error) {
      console.error(error);
      showToast('No se pudo conectar con el servidor de autenticacion.');
      return false;
    }
  };

  const registerUser = async (registrationData) => {
    try {
      const response = await fetch(`${API_URL}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(registrationData),
      });

      const data = await response.json();
      if (!response.ok) {
        showToast(data.detail || 'Error al registrar la cuenta.');
        return false;
      }

      saveSession(data.accessToken, data.user);
      await fetchAllData();
      showToast(`Cuenta creada con rol de ${data.user.role === 'driver' ? 'Conductor' : 'Cliente'}.`);
      return true;
    } catch (error) {
      console.error(error);
      showToast('Error de conexion al crear la cuenta.');
      return false;
    }
  };

  const updateUserProfile = async (profileData) => {
    try {
      const response = await fetch(`${API_URL}/api/auth/profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(profileData),
      });

      const data = await response.json();
      if (!response.ok) {
        showToast(data.detail || 'No se pudo actualizar el perfil.');
        return false;
      }

      localStorage.setItem('motored_user', JSON.stringify(data));
      setCurrentUser(data);
      await fetchAllData();
      showToast('Perfil actualizado correctamente.');
      return true;
    } catch (error) {
      console.error(error);
      showToast('Error de conexion al guardar el perfil.');
      return false;
    }
  };

  const syncAuthenticatedUser = async () => {
    if (!authToken) return;
    try {
      const response = await fetch(`${API_URL}/api/auth/me`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!response.ok) return;

      const freshUser = await response.json();
      localStorage.setItem('motored_user', JSON.stringify(freshUser));
      setCurrentUser(freshUser);
      setActiveSection(getDefaultSection(freshUser?.role));
      if (freshUser.role === 'driver' && typeof freshUser.isOnline === 'boolean') {
        setDriverOnline(freshUser.isOnline);
      }
    } catch (error) {
      console.error('Error sincronizando sesion del usuario:', error);
    }
  };

  const fetchAllData = async () => {
    try {
      setLoading(true);
      const headers = authToken ? { Authorization: `Bearer ${authToken}` } : {};
      const [driversRes, ordersRes] = await Promise.all([
        fetch(`${API_URL}/api/drivers`),
        fetch(`${API_URL}/api/orders`, { headers }),
      ]);

      if (driversRes.ok) {
        const driversData = await driversRes.json();
        setDrivers(driversData);
      }
      if (ordersRes.ok) {
        const ordersData = await ordersRes.json();
        setOrders(ordersData);
      }
    } catch (error) {
      console.error('Error conectando con el backend:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchClientOrders = async () => {
    if (!authToken || currentUser?.role !== 'client') return;
    try {
      setLoadingClientOrders(true);
      const response = await fetch(`${API_URL}/api/orders/my`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!response.ok) return;
      const data = await response.json();
      setClientOrders(data);
    } catch (error) {
      console.error('Error cargando solicitudes del cliente:', error);
    } finally {
      setLoadingClientOrders(false);
    }
  };

  const acceptClientProposal = async (orderId, proposalId) => {
    try {
      const response = await fetch(`${API_URL}/api/orders/${orderId}/accept/${proposalId}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await response.json();
      if (!response.ok) {
        showToast(data.detail || 'No se pudo aceptar la postulacion.');
        return false;
      }

      await fetchClientOrders();
      await fetchAllData();
      showToast(`Oferta de ${data.driverName} aceptada. Servicio asignado.`);
      return true;
    } catch (error) {
      console.error('Error aceptando postulacion:', error);
      showToast('Error de conexion al aceptar la oferta.');
      return false;
    }
  };

  const rejectClientProposal = async (orderId, proposalId) => {
    try {
      const response = await fetch(`${API_URL}/api/orders/${orderId}/proposals/${proposalId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await response.json();
      if (!response.ok) {
        showToast(data.detail || 'No se pudo rechazar la postulacion.');
        return false;
      }

      setClientOrders((prev) =>
        prev.map((order) =>
          order.id === orderId
            ? {
                ...order,
                applicantsCount: Math.max((order.applicantsCount || 1) - 1, 0),
                proposals: (order.proposals || []).filter((p) => p.id !== proposalId),
              }
            : order
        )
      );
      showToast('Postulacion rechazada.');
      return true;
    } catch (error) {
      console.error('Error rechazando postulacion:', error);
      showToast('Error de conexion al rechazar la oferta.');
      return false;
    }
  };

  const cancelClientOrder = async (orderId) => {
    try {
      const response = await fetch(`${API_URL}/api/orders/${orderId}/cancel`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await response.json();
      if (!response.ok) {
        showToast(data.detail || 'No se pudo cancelar la solicitud.');
        return false;
      }

      setClientOrders((prev) =>
        prev.map((order) =>
          order.id === orderId ? { ...order, status: 'cancelada', proposals: [] } : order
        )
      );
      setOrders((prev) =>
        prev.map((order) => (order.id === orderId ? { ...order, status: 'cancelada' } : order))
      );
      showToast('Solicitud cancelada correctamente.');
      return true;
    } catch (error) {
      console.error('Error cancelando solicitud:', error);
      showToast('Error de conexion al cancelar la solicitud.');
      return false;
    }
  };

  useEffect(() => {
    if (authToken) {
      syncAuthenticatedUser();
      fetchAllData();
      if (currentUser?.role === 'client') {
        fetchClientOrders();
      }
    }
  }, [authToken]);

  const switchView = () => {
    showToast('Tu vista esta asignada segun el rol de tu cuenta.');
  };

  const toggleDriverStatus = async () => {
    if (!authToken || currentUser?.role !== 'driver' || isUpdatingDriverStatus) {
      return;
    }

    const nextStatus = !driverOnline;
    setIsUpdatingDriverStatus(true);

    try {
      const response = await fetch(`${API_URL}/api/drivers/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ isOnline: nextStatus }),
      });

      const data = await response.json();
      if (!response.ok) {
        showToast(data.detail || 'No se pudo actualizar el estado de disponibilidad.');
        return;
      }

      setDriverOnline(data.isOnline);

      if (currentUser) {
        const updatedUser = { ...currentUser, isOnline: data.isOnline };
        localStorage.setItem('motored_user', JSON.stringify(updatedUser));
        setCurrentUser(updatedUser);
      }

      setDrivers((prev) =>
        prev.map((driver) =>
          driver.id === data.driverId
            ? { ...driver, isOnline: data.isOnline, status: data.status }
            : driver
        )
      );

      showToast(
        data.isOnline
          ? 'Ahora estas marcado como Disponible para recibir carreras.'
          : 'Estado cambiado a Fuera de servicio.'
      );
    } catch (error) {
      console.error('Error actualizando disponibilidad:', error);
      showToast('Error de conexion al cambiar tu disponibilidad.');
    } finally {
      setIsUpdatingDriverStatus(false);
    }
  };

  const openOrderModal = (presetService = 'Carrera urbana', directDriver = null) => {
    setOrderModalPreset(presetService);
    setSelectedDriverForDirect(directDriver);
    setIsOrderModalOpen(true);
  };

  const closeOrderModal = () => {
    setIsOrderModalOpen(false);
    setSelectedDriverForDirect(null);
  };

  const openApplyModal = (orderId) => {
    const target = orders.find((o) => o.id === orderId);
    if (target) {
      setCurrentApplyingOrder(target);
      setIsApplyModalOpen(true);
    }
  };

  const closeApplyModal = () => {
    setIsApplyModalOpen(false);
    setCurrentApplyingOrder(null);
  };

  const addOrder = async (orderData) => {
    try {
      const response = await fetch(`${API_URL}/api/orders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          serviceType: orderData.serviceType,
          clientName: currentUser?.fullName || orderData.clientName,
          clientPhone: currentUser?.phone || orderData.clientPhone,
          origin: orderData.origin,
          destination: orderData.destination,
          details: orderData.details || '',
          payment: orderData.payment,
          habeasDataAccepted: true,
        }),
      });

      if (!response.ok) throw new Error('Error al guardar la solicitud');

      const createdOrder = await response.json();
      setOrders((prev) => [createdOrder, ...prev]);
      if (currentUser?.role === 'client') {
        await fetchClientOrders();
      }
      closeOrderModal();
      showToast('Solicitud publicada correctamente.');
      return createdOrder;
    } catch (error) {
      console.error(error);
      showToast('Error al publicar la solicitud.');
      return null;
    }
  };

  const applyToOrder = async (orderId, price, time) => {
    try {
      const response = await fetch(`${API_URL}/api/orders/${orderId}/apply`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          price: price || 'A convenir',
          time: time,
          driverName: currentDriver.name,
          driverPlate: currentDriver.plate,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        showToast(data.detail || 'No se pudo registrar la postulacion.');
        if (response.status === 400 && data.detail?.includes('Ya enviaste')) {
          setOrders((prev) =>
            prev.map((o) => (o.id === orderId ? { ...o, hasApplied: true } : o))
          );
          closeApplyModal();
        }
        return null;
      }

      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? { ...o, applicantsCount: (o.applicantsCount || 0) + 1, hasApplied: true }
            : o
        )
      );

      closeApplyModal();
      showToast(`Postulacion enviada a ${data.clientName}.`);

      return { waUrl: data.whatsappUrl, message: data.messageText };
    } catch (error) {
      console.error(error);
      showToast('No se pudo registrar la postulacion.');
      return null;
    }
  };

  const cancelProposal = async (orderId) => {
    try {
      const response = await fetch(`${API_URL}/api/orders/${orderId}/apply`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });

      const data = await response.json();
      if (!response.ok) {
        showToast(data.detail || 'No se pudo cancelar la postulacion.');
        return false;
      }

      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                applicantsCount: Math.max((o.applicantsCount || 1) - 1, 0),
                hasApplied: false,
              }
            : o
        )
      );

      showToast('Postulacion cancelada.');
      return true;
    } catch (error) {
      console.error(error);
      showToast('Error al cancelar la postulacion.');
      return false;
    }
  };

  const registerDriver = async (driverData) => {
    try {
      const response = await fetch(`${API_URL}/api/drivers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: driverData.name,
          phone: driverData.phone,
          vehicle: driverData.vehicle,
          vehicleModel:
            driverData.vehicleModel ||
            (driverData.vehicle === 'moto' ? 'Motocicleta Estandar' : 'Motocarro de Carga'),
          plate: driverData.plate.toUpperCase(),
          baseBarrio: driverData.baseBarrio,
        }),
      });

      if (!response.ok) throw new Error('Error al registrar conductor');

      const createdDriver = await response.json();
      setDrivers((prev) => [...prev, createdDriver]);
      showToast(`Conductor ${createdDriver.name} guardado.`);
      return createdDriver;
    } catch (error) {
      console.error(error);
      showToast('Error al registrar el conductor.');
      return null;
    }
  };

  const openOrdersCount = orders.filter((o) => o.status === 'pendiente').length;

  return (
    <AppContext.Provider
      value={{
        currentUser,
        authToken,
        loginUser,
        registerUser,
        updateUserProfile,
        logoutUser,
        activeSection,
        setActiveSection,
        openProfile,
        closeProfile,
        activeView,
        switchView,
        drivers,
        orders,
        loading,
        fetchAllData,
        clientOrders,
        loadingClientOrders,
        fetchClientOrders,
        acceptClientProposal,
        rejectClientProposal,
        cancelClientOrder,
        openOrdersCount,
        driverOnline,
        isUpdatingDriverStatus,
        toggleDriverStatus,
        currentDriver,
        selectedRouteOrder,
        openOrderRoute,
        clearSelectedRoute,
        isOrderModalOpen,
        orderModalPreset,
        selectedDriverForDirect,
        openOrderModal,
        closeOrderModal,
        isApplyModalOpen,
        currentApplyingOrder,
        openApplyModal,
        closeApplyModal,
        addOrder,
        applyToOrder,
        cancelProposal,
        registerDriver,
        toast,
        showToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp debe ser usado dentro de un AppProvider');
  }
  return context;
}