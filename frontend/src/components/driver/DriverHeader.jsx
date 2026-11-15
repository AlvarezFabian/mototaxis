import React from 'react';
import { useApp } from '../../context/AppContext';
import { Compass, User, Bike } from 'lucide-react';

export default function DriverHeader() {
  const { currentDriver, driverOnline, isUpdatingDriverStatus, toggleDriverStatus } = useApp();

  return (
    <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white rounded-2xl p-6 sm:p-7 border border-slate-800/80 shadow-md">
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
        <div className="space-y-3 max-w-2xl">
          <div className="flex items-center gap-2">
            <span className="p-2 bg-brand-500/10 text-brand-400 rounded-xl border border-brand-500/20">
              <Compass className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                Bolsa de Pedidos
              </h2>
              <p className="text-xs text-slate-400">
                Sabanalarga, Atlántico · Solicitudes comunitarias en vivo
              </p>
            </div>
          </div>

          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Revisa las solicitudes de los usuarios, postúlate con tu propuesta y navega directamente la ruta.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-slate-300">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-800/80 border border-slate-700/60 font-medium">
              <User className="w-3.5 h-3.5 text-slate-400" />
              <span>{currentDriver.name}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-800/80 border border-slate-700/60 font-medium">
              <Bike className="w-3.5 h-3.5 text-slate-400" />
              <span className="font-mono">{currentDriver.plate}</span>
            </span>
          </div>
        </div>

        {/* Switch de disponibilidad */}
        <div className="w-full lg:w-auto flex lg:flex-col items-center lg:items-end justify-between gap-2.5 pt-4 lg:pt-0 border-t lg:border-t-0 border-slate-800/80">
          <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
            Disponibilidad
          </span>
          <button
            onClick={toggleDriverStatus}
            disabled={isUpdatingDriverStatus}
            className={`px-4 py-2 text-xs font-semibold rounded-xl shadow-sm flex items-center gap-2 transition-all active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed ${
              driverOnline
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                : 'bg-slate-800 hover:bg-slate-750 text-slate-300 border border-slate-700'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                driverOnline ? 'bg-white animate-pulse' : 'bg-slate-400'
              }`}
            />
            <span>{driverOnline ? 'Disponible' : 'Fuera de Servicio'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}