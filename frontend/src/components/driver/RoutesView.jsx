import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { MapPin, Navigation, ArrowLeft, RefreshCw, Compass, ShieldCheck } from 'lucide-react';

export default function RoutesView() {
  const { selectedRouteOrder, clearSelectedRoute, currentDriver } = useApp();
  const [driverLocation, setDriverLocation] = useState(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState(null);

  const defaultCoords = {
    lat: 10.6333,
    lng: -74.9167,
    label: currentDriver?.baseBarrio
      ? `${currentDriver.baseBarrio}, Sabanalarga`
      : 'Plaza Principal, Sabanalarga',
  };

  const getDriverGPS = () => {
    if (!navigator.geolocation) {
      setLocationError('Tu navegador no soporta geolocalización.');
      return;
    }
    setLocating(true);
    setLocationError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setDriverLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          label: 'Tu ubicación actual (GPS)',
        });
        setLocating(false);
      },
      (err) => {
        console.warn('GPS no disponible:', err);
        setLocationError('No se pudo obtener GPS en vivo. Usando punto base en Sabanalarga.');
        setDriverLocation(defaultCoords);
        setLocating(false);
      },
      { timeout: 8000, enableHighAccuracy: true }
    );
  };

  useEffect(() => {
    getDriverGPS();
  }, []);

  const activeOrigin = driverLocation
    ? `${driverLocation.lat},${driverLocation.lng}`
    : `${defaultCoords.label}, Atlantico, Colombia`;

  let destinationQuery = null;
  if (selectedRouteOrder) {
    const rawDest = selectedRouteOrder.origin || selectedRouteOrder.destination;
    destinationQuery = rawDest.toLowerCase().includes('barranquilla')
      ? `${rawDest}, Atlantico, Colombia`
      : `${rawDest}, Sabanalarga, Atlantico, Colombia`;
  }

  const mapSrc = destinationQuery
    ? `https://www.google.com/maps?saddr=${encodeURIComponent(
        activeOrigin
      )}&daddr=${encodeURIComponent(destinationQuery)}&output=embed`
    : `https://www.google.com/maps?q=${encodeURIComponent(
        driverLocation ? `${driverLocation.lat},${driverLocation.lng}` : 'Sabanalarga, Atlantico, Colombia'
      )}&z=15&output=embed`;

  return (
    <div className="space-y-4">
      {/* Barra superior de rutas */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-brand-50 text-brand-600 rounded-xl border border-brand-100">
            <Compass className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              {selectedRouteOrder ? 'Ruta de Servicio' : 'Mapa y Ubicación del Conductor'}
            </h2>
            <p className="text-xs text-slate-500">
              {selectedRouteOrder
                ? `Guiando hacia ${selectedRouteOrder.clientName} (${selectedRouteOrder.serviceType})`
                : 'Ubicación en vivo en Sabanalarga'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          {selectedRouteOrder && (
            <button
              onClick={clearSelectedRoute}
              className="flex-1 sm:flex-none px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Volver a la Bolsa</span>
            </button>
          )}

          <button
            onClick={getDriverGPS}
            disabled={locating}
            className="flex-1 sm:flex-none px-3.5 py-2 bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold rounded-xl shadow-sm flex items-center justify-center gap-1.5 transition-all disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${locating ? 'animate-spin' : ''}`} />
            <span>{locating ? 'Buscando GPS...' : 'Actualizar Mi Posición'}</span>
          </button>
        </div>
      </div>

      {/* Tarjeta con detalles de la orden si fue seleccionada */}
      {selectedRouteOrder && (
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="flex items-start gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 mt-1 shrink-0" />
            <div>
              <p className="text-[10px] font-bold uppercase text-slate-400">Punto de Partida (Tú)</p>
              <p className="font-semibold text-slate-800">
                {driverLocation?.label || defaultCoords.label}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <MapPin className="w-4 h-4 text-brand-600 mt-0.5 shrink-0" />
            <div>
              <p className="text-[10px] font-bold uppercase text-slate-400">Recoger Cliente</p>
              <p className="font-semibold text-slate-800">{selectedRouteOrder.origin}</p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Navigation className="w-4 h-4 text-purple-600 mt-0.5 shrink-0" />
            <div>
              <p className="text-[10px] font-bold uppercase text-slate-400">Destino del Pedido</p>
              <p className="font-semibold text-slate-800">{selectedRouteOrder.destination}</p>
            </div>
          </div>
        </div>
      )}

      {locationError && (
        <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 px-3 py-2 rounded-xl">
          {locationError}
        </p>
      )}

      {/* Contenedor del mapa integrado en el sistema */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm h-[520px] relative">
        <iframe
          title="Mapa de Rutas MotoRed"
          src={mapSrc}
          className="w-full h-full border-0"
          loading="lazy"
          allowFullScreen
        />

        <div className="absolute bottom-3 left-3 bg-white/95 backdrop-blur-sm px-3 py-1.5 rounded-xl border border-slate-200 shadow text-[11px] font-medium text-slate-700 flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
          <span>Navegación integrada en MotoRed</span>
        </div>
      </div>
    </div>
  );
}
