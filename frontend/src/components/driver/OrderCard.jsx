import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { buildGoogleMapsRouteUrl } from '../../services/whatsapp';
import { maskPhoneNumber } from '../../utils/habeasData';
import {
  Send,
  Map,
  CheckCircle2,
  XCircle,
  MapPin,
  Clock,
  Banknote,
  FileText,
  Phone,
  Users,
} from 'lucide-react';

export default function OrderCard({ order }) {
  const { openApplyModal, cancelProposal, openOrderRoute } = useApp();
  const [canceling, setCanceling] = useState(false);

  const isApplied = Boolean(order.hasApplied);

  let typeBadge = 'bg-sky-50 text-sky-700 border-sky-200/80';
  if (order.serviceType === 'Mandado de compra') {
    typeBadge = 'bg-amber-50 text-amber-700 border-amber-200/80';
  } else if (order.serviceType === 'Encomienda intermunicipal') {
    typeBadge = 'bg-indigo-50 text-indigo-700 border-indigo-200/80';
  }

  const handleOpenMaps = () => {
    openOrderRoute(order);
  };

  const handleCancelApply = async () => {
    setCanceling(true);
    await cancelProposal(order.id);
    setCanceling(false);
  };

  const maskedPhone = order.maskedPhone || maskPhoneNumber(order.clientPhone);

  return (
    <div className="group relative bg-white border border-slate-200/90 hover:border-slate-300 rounded-2xl p-5 shadow-sm hover:shadow-lg transition-all duration-200 flex flex-col justify-between">
      <div className="space-y-4">
        {/* Top: Servicio, hora y conteo de postulaciones */}
        <div className="flex items-center justify-between gap-2">
          <span className={`inline-flex items-center px-2.5 py-1 text-[11px] font-semibold tracking-wide rounded-full border ${typeBadge}`}>
            {order.serviceType}
          </span>
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400 font-medium">
            <Clock className="w-3.5 h-3.5" />
            <span>{order.createdAt}</span>
          </div>
        </div>

        {/* Cliente y telefono enmascarado */}
        <div className="flex items-start justify-between gap-3 pt-1">
          <div className="min-w-0">
            <h4 className="font-bold text-slate-900 text-base leading-snug truncate">
              {order.clientName}
            </h4>
            <div className="inline-flex items-center gap-1.5 text-xs text-slate-600 font-medium mt-1 bg-slate-100/80 px-2 py-0.5 rounded-md">
              <Phone className="w-3 h-3 text-slate-400" />
              <span className="tracking-wider font-mono">{maskedPhone}</span>
            </div>
          </div>

          <div className="shrink-0 flex items-center gap-1 text-xs font-semibold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-full">
            <Users className="w-3.5 h-3.5 text-slate-500" />
            <span>{order.applicantsCount || 0}</span>
          </div>
        </div>

        {/* Ruta y detalles estructurados */}
        <div className="space-y-2.5 text-xs bg-slate-50/70 p-3.5 rounded-xl border border-slate-100">
          <div className="flex items-start gap-2.5">
            <div className="flex flex-col items-center mt-0.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-emerald-100" />
              <span className="w-0.5 h-4 bg-slate-200 my-0.5" />
              <MapPin className="w-3.5 h-3.5 text-brand-600" />
            </div>
            <div className="flex-1 min-w-0 space-y-1.5">
              <div>
                <p className="text-[10px] uppercase tracking-wider font-bold text-slate-400">Origen</p>
                <p className="font-medium text-slate-800 leading-tight truncate">{order.origin}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider font-bold text-slate-400">Destino</p>
                <p className="font-medium text-slate-800 leading-tight truncate">{order.destination}</p>
              </div>
            </div>
          </div>

          {(order.details || order.payment) && (
            <div className="pt-2 border-t border-slate-200/60 grid grid-cols-1 gap-1.5 text-slate-600">
              {order.details && (
                <div className="flex items-center gap-1.5 truncate">
                  <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">{order.details}</span>
                </div>
              )}
              {order.payment && (
                <div className="flex items-center gap-1.5 text-slate-700 font-medium">
                  <Banknote className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>{order.payment}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Botonera de acciones */}
      <div className="pt-4 mt-4 border-t border-slate-100">
        <div className="flex items-center gap-2">
          {isApplied ? (
            <>
              <div className="flex-1 py-2 px-3 bg-emerald-50 border border-emerald-200/90 text-emerald-700 font-semibold text-xs rounded-xl flex items-center justify-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Postulado</span>
              </div>
              <button
                type="button"
                onClick={handleCancelApply}
                disabled={canceling}
                className="py-2 px-3 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-semibold text-xs rounded-xl flex items-center justify-center gap-1 transition-colors disabled:opacity-50"
                title="Cancelar postulacion"
              >
                <XCircle className="w-4 h-4 text-rose-500" />
                <span className="hidden sm:inline">Cancelar</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => openApplyModal(order.id)}
              className="flex-1 py-2.5 px-4 bg-brand-600 hover:bg-brand-700 text-white font-semibold text-xs rounded-xl shadow-sm hover:shadow flex items-center justify-center gap-2 transition-all active:scale-[0.99]"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Postularme al Servicio</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleOpenMaps}
            title="Ver Ruta en el sistema"
            className="p-2.5 bg-slate-100 hover:bg-slate-200/80 text-slate-700 rounded-xl transition-colors flex items-center justify-center border border-slate-200/70 shrink-0"
          >
            <Map className="w-4 h-4 text-emerald-600" />
          </button>
        </div>
      </div>
    </div>
  );
}
