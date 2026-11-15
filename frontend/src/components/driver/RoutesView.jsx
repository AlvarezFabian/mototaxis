import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import {
  MapPin,
  Navigation,
  ArrowLeft,
  RefreshCw,
  Compass,
  Clock,
  Locate,
  ShieldAlert,
  MapPinOff,
} from 'lucide-react';

export default function RoutesView() {
  const { selectedRouteOrder, clearSelectedRoute, currentDriver } = useApp();
  const [driverLocation, setDriverLocation] = useState(null);
  const [locating, setLocating] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [isMobileDevice, setIsMobileDevice] = useState(false);

  const defaultCoords = {
    lat: 10.6333,
    lng: -74.9167,
    label: currentDriver?.baseBarrio
      ? `${currentDriver.baseBarrio}, Sabanalarga`
      : 'Plaza Principal, Sabanalarga',
  };

  useEffect(() => {
    // Detecta si es movil para personalizar el diseno de solicitud de permiso
    const userAgent = navigator.userAgent || navigator.vendor || window.opera;
    const isMobile = /android|iphone|ipad|ipod|windows phone/i.test(userAgent) || window.innerWidth < 768;
    setIsMobileDevice(isMobile);

    // En computadoras solicita acceso a la ubicacion mediante el navegador
    if (!isMobile) {
      requestLocation();
    }
  }, []);

  const requestLocation = () => {
    if (!navigator.geolocation) {
      setDriverLocation(defaultCoords);
      return;
    }

    setLocating(true);
    setPermissionDenied(false);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setDriverLocation({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          accuracy: Math.round(pos.coords.accuracy),
          label: 'Ubicacion GPS en vivo',
          isLiveGPS: true,
        });
        setPermissionDenied(false);
        setLocating(false);
      },
      (err) => {
        if (err.code === 1) {
          setPermissionDenied(true);
        }
        setDriverLocation(defaultCoords);
        setLocating(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  };

  const activeOrigin = driverLocation?.lat && driverLocation?.lng
    ? `${driverLocation.lat},${driverLocation.lng}`
    : `${defaultCoords.label}, Atlantico, Colombia`;

  let destinationQuery = null;
  let isIntermunicipal = false;
  if (selectedRouteOrder) {
    const rawDest = selectedRouteOrder.origin || selectedRouteOrder.destination;
    isIntermunicipal = rawDest.toLowerCase().includes('barranquilla');
    destinationQuery = isIntermunicipal
      ? `${rawDest}, Atlantico, Colombia`
      : `${rawDest}, Sabanalarga, Atlantico, Colombia`;
  }

  // Estimacion de tiempo basada en tipo de servicio y distancia tipica en moto
  let estimatedArrival = '5 - 10 min';
  let estimatedDistance = '2.5 km aprox.';
  if (isIntermunicipal) {
    estimatedArrival = '45 - 60 min';
    estimatedDistance = '42 km aprox.';
  } else if (selectedRouteOrder?.serviceType === 'Mandado de compra') {
    estimatedArrival = '10 - 15 min';
    estimatedDistance = '3.8 km aprox.';
  }

  // Genera el mapa interno con el trazado de la ruta activa o el punto del conductor
  const mapEmbedUrl = destinationQuery
    ? `https://maps.google.com/maps?saddr=${encodeURIComponent(
        activeOrigin
      )}&daddr=${encodeURIComponent(destinationQuery)}&hl=es&output=embed`
    : `https://maps.google.com/maps?q=${encodeURIComponent(
        driverLocation?.lat
          ? `${driverLocation.lat},${driverLocation.lng}`
          : 'Sabanalarga, Atlantico, Colombia'
      )}&hl=es&z=15&output=embed`;

  return (
    <div className="space-y-4">
      {/* Barra superior de navegacion de rutas */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-brand-50 text-brand-600 rounded-xl border border-brand-100 shrink-0">
            <Compass className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              {selectedRouteOrder ? 'Ruta de Servicio Activa' : 'Mapa de Ubicacion del Conductor'}
            </h2>
            <p className="text-xs text-slate-500">
              {selectedRouteOrder
                ? `Guiando hacia ${selectedRouteOrder.clientName} (${selectedRouteOrder.serviceType})`
                : 'Punto de espera y patrullaje en Sabanalarga'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedRouteOrder && (
            <button
              onClick={clearSelectedRoute}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 flex items-center gap-1.5 transition-colors"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>Volver a la Bolsa</span>
            </button>
          )}

          <button
            onClick={requestLocation}
            disabled={locating}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-brand-600 text-white hover:bg-brand-700 flex items-center gap-1.5 transition-all disabled:opacity-60 shadow-sm"
          >
            <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${locating ? 'animate-spin' : ''}`} />
            <span>{locating ? 'Obteniendo GPS...' : 'Actualizar GPS'}</span>
          </button>
        </div>
      </div>

      {/* Card tipo celular para solicitar acceso a ubicacion cuando no este concedido */}
      {!driverLocation?.isLiveGPS && !locating && (
        <div className="bg-slate-900 text-white rounded-2xl p-5 shadow-lg border border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 animate-scale-up">
          <div className="flex items-start gap-3.5 max-w-xl">
            <div className="p-3 bg-brand-500/20 text-brand-400 rounded-2xl border border-brand-400/30 shrink-0">
              <Locate className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm sm:text-base font-bold text-white">
                Permitir acceso a tu ubicacion
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                MotoRed necesita conocer tu posicion para calcular la ruta exacta hacia la direccion del cliente y darte un tiempo estimado preciso.
              </p>
            </div>
          </div>

          <div className="w-full sm:w-auto flex items-center gap-2 shrink-0">
            <button
              onClick={requestLocation}
              className="w-full sm:w-auto px-5 py-2.5 bg-brand-500 hover:bg-brand-600 text-white text-xs font-bold rounded-xl shadow-md flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
            >
              <Locate className="w-4 h-4" />
              <span>Permitir Ubicacion</span>
            </button>
          </div>
        </div>
      )}

      {/* Alerta si el usuario rechazo el permiso en el navegador */}
      {permissionDenied && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 text-xs p-3.5 rounded-2xl flex items-center gap-2.5">
          <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
          <span>
            Has denegado el acceso al GPS. Para ver tu ubicacion real en el mapa, habilita los permisos de localizacion en la barra de tu navegador.
          </span>
        </div>
      )}

      {/* Panel de ruta detallada con grilla responsive ordenada */}
      {selectedRouteOrder && (
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
          {/* Posicion del conductor */}
          <div className="p-3 bg-slate-50/70 border border-slate-100 rounded-xl flex items-start gap-3">
            <span className="w-3 h-3 rounded-full bg-emerald-500 ring-4 ring-emerald-100 mt-0.5 shrink-0" />
            <div className="min-w-0">
              <p className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
                Tu Posicion
              </p>
              <p className="font-semibold text-slate-900 truncate">
                {driverLocation?.label || defaultCoords.label}
              </p>
              <p className="text-[11px] text-slate-500 font-mono truncate">
                {driverLocation?.isLiveGPS ? `${driverLocation.lat}, ${driverLocation.lng}` : 'Sabanalarga centro'}
              </p>
            </div>
          </div>

          {/* Punto de recogida */}
          <div className="p-3 bg-slate-50/70 border border-slate-100 rounded-xl flex items-start gap-3">
            <MapPin className="w-4 h-4 text-brand-600 mt-0.5 shrink-0" />
            <div className="min-w-0">
              <p className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
                Recoger
              </p>
              <p className="font-semibold text-slate-900 truncate">
                {selectedRouteOrder.origin}
              </p>
              <p className="text-[11px] text-slate-500 truncate">
                {selectedRouteOrder.clientName}
              </p>
            </div>
          </div>

          {/* Destino final */}
          <div className="p-3 bg-slate-50/70 border border-slate-100 rounded-xl flex items-start gap-3">
            <Navigation className="w-4 h-4 text-purple-600 mt-0.5 shrink-0" />
            <div className="min-w-0">
              <p className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
                Destino
              </p>
              <p className="font-semibold text-slate-900 truncate">
                {selectedRouteOrder.destination}
              </p>
              <p className="text-[11px] text-slate-500 truncate">
                {selectedRouteOrder.serviceType}
              </p>
            </div>
          </div>

          {/* Tiempo estimado de llegada en tarjeta completa sin desbordar */}
          <div className="p-3 bg-emerald-50/60 border border-emerald-100/90 rounded-xl flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-2 bg-emerald-100 text-emerald-700 rounded-lg shrink-0">
                <Clock className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] uppercase font-bold tracking-wider text-emerald-700">
                  Estimado
                </p>
                <p className="text-sm font-extrabold text-emerald-800 leading-tight">
                  {estimatedArrival}
                </p>
              </div>
            </div>
            <span className="text-[10px] font-bold text-emerald-800 bg-white px-2 py-1 rounded-md border border-emerald-200 shadow-xs shrink-0">
              {estimatedDistance}
            </span>
          </div>
        </div>
      )}

      {/* Contenedor del mapa integrado en el sistema con visualizacion de ruta */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm h-[420px] sm:h-[500px] lg:h-[540px] relative">
        <iframe
          title="Mapa de Navegacion Interno MotoRed"
          src={mapEmbedUrl}
          className="w-full h-full border-0"
          loading="lazy"
        />

        {/* Barra de estado flotante interna adaptativa */}
        <div className="absolute top-3 left-3 right-3 sm:right-auto max-w-sm bg-white/95 backdrop-blur-sm px-3 py-1.5 rounded-xl border border-slate-200 shadow text-xs flex items-center gap-2">
          <span
            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
              driverLocation?.isLiveGPS ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
            }`}
          />
          <span className="font-semibold text-slate-800 shrink-0">
            {driverLocation?.isLiveGPS ? 'GPS Conductor Activo' : 'Punto Base'}
          </span>
          {selectedRouteOrder && (
            <span className="text-slate-400 truncate">| {selectedRouteOrder.origin}</span>
          )}
        </div>

        <div className="hidden sm:flex absolute bottom-3 left-3 bg-white/95 backdrop-blur-sm px-3 py-1.5 rounded-xl border border-slate-200 shadow text-[11px] font-medium text-slate-700 items-center gap-1.5">
          <Compass className="w-3.5 h-3.5 text-brand-600" />
          <span>Navegacion Interna MotoRed Sabanalarga</span>
        </div>
      </div>
    </div>
  );
}
