import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  MapPin,
  Navigation,
  Wallet,
  UserCheck,
  XCircle,
  PlusCircle,
  ClipboardList,
  RefreshCw,
  CheckCircle2,
  X,
  Star,
  Bike,
  Phone,
  ChevronRight,
  Bell,
} from 'lucide-react';

const ACTIVE_STATUSES = ['pendiente', 'abierta', 'asignada', 'en_curso'];
const HISTORY_STATUSES = ['completada', 'cancelada'];

const STATUS_STYLES = {
  pendiente: { label: 'Pendiente', classes: 'bg-amber-50 text-amber-700 border-amber-200' },
  abierta: { label: 'Pendiente', classes: 'bg-amber-50 text-amber-700 border-amber-200' },
  asignada: { label: 'Asignada', classes: 'bg-blue-50 text-blue-700 border-blue-200' },
  en_curso: { label: 'En curso', classes: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  completada: { label: 'Completada', classes: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  cancelada: { label: 'Cancelada', classes: 'bg-slate-100 text-slate-600 border-slate-200' },
};

export default function ClientOrdersScreen() {
  const {
    clientOrders,
    loadingClientOrders,
    fetchClientOrders,
    acceptClientProposal,
    rejectClientProposal,
    cancelClientOrder,
    openOrderModal,
  } = useApp();

  // Controla la pestana principal entre postulantes entrantes y solicitudes propias
  const [mainFilter, setMainFilter] = useState('postulantes');
  const [ordersSubFilter, setOrdersSubFilter] = useState('activas');
  const [selectedProposalItem, setSelectedProposalItem] = useState(null);
  const [selectedOrderDetail, setSelectedOrderDetail] = useState(null);
  const [processingKey, setProcessingKey] = useState(null);

  useEffect(() => {
    fetchClientOrders();
  }, []);

  // Agrupa las ofertas de solicitudes abiertas para mostrarlas como notificaciones
  const incomingProposals = clientOrders
    .filter((order) => order.status === 'pendiente' || order.status === 'abierta')
    .flatMap((order) =>
      (order.proposals || []).map((proposal) => ({
        ...proposal,
        order,
      }))
    );

  const activeOrders = clientOrders.filter((order) => ACTIVE_STATUSES.includes(order.status));
  const historyOrders = clientOrders.filter((order) => HISTORY_STATUSES.includes(order.status));
  const displayedOrders = ordersSubFilter === 'activas' ? activeOrders : historyOrders;

  const handleAccept = async (event, orderId, proposalId) => {
    if (event) event.stopPropagation();
    setProcessingKey(`accept-${proposalId}`);
    const isSuccess = await acceptClientProposal(orderId, proposalId);
    setProcessingKey(null);
    if (isSuccess) {
      setSelectedProposalItem(null);
      setSelectedOrderDetail(null);
    }
  };

  const handleReject = async (event, orderId, proposalId) => {
    if (event) event.stopPropagation();
    setProcessingKey(`reject-${proposalId}`);
    const isSuccess = await rejectClientProposal(orderId, proposalId);
    setProcessingKey(null);
    if (!isSuccess) return;

    setSelectedProposalItem(null);
    if (selectedOrderDetail && selectedOrderDetail.id === orderId) {
      setSelectedOrderDetail((prev) =>
        prev
          ? {
              ...prev,
              proposals: (prev.proposals || []).filter((item) => item.id !== proposalId),
            }
          : null
      );
    }
  };

  const handleCancelOrder = async (event, orderId) => {
    if (event) event.stopPropagation();
    setProcessingKey(`cancel-${orderId}`);
    const isSuccess = await cancelClientOrder(orderId);
    setProcessingKey(null);
    if (isSuccess) {
      setSelectedOrderDetail(null);
    }
  };

  // Construye el enlace directo de WhatsApp solo cuando el conductor tiene telefono registrado
  const buildDriverWhatsappUrl = (proposal, order) => {
    const digits = (proposal.driverPhone || '').replace(/\D/g, '');
    if (!digits) return null;
    const phone = digits.startsWith('57') ? digits : `57${digits}`;
    const text = encodeURIComponent(
      `Hola ${proposal.driverName}, acepte tu oferta en MotoRed para la solicitud #${order.id} (${order.origin} - ${order.destination}).`
    );
    return `https://wa.me/${phone}?text=${text}`;
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Centro de Solicitudes y Ofertas</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Toca cualquier tarjeta para ver el detalle completo, aceptar un conductor o gestionar tu pedido.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={fetchClientOrders}
            disabled={loadingClientOrders}
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 text-xs font-semibold hover:bg-slate-100 transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingClientOrders ? 'animate-spin' : ''}`} />
            <span>Actualizar</span>
          </button>

          <button
            type="button"
            onClick={() => openOrderModal('Carrera urbana')}
            className="px-4 py-2.5 rounded-xl bg-brand-600 text-white text-xs font-semibold hover:bg-brand-700 transition-colors flex items-center justify-center gap-2"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Nueva Solicitud</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMainFilter('postulantes')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors flex items-center gap-2 ${
              mainFilter === 'postulantes'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            <span>Postulantes</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold ${
                mainFilter === 'postulantes'
                  ? 'bg-brand-500 text-white'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              {incomingProposals.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMainFilter('solicitudes')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors flex items-center gap-2 ${
              mainFilter === 'solicitudes'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" />
            <span>Mis Solicitudes</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold ${
                mainFilter === 'solicitudes'
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              {clientOrders.length}
            </span>
          </button>
        </div>

        {mainFilter === 'solicitudes' && (
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setOrdersSubFilter('activas')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                ordersSubFilter === 'activas'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Activas ({activeOrders.length})
            </button>
            <button
              type="button"
              onClick={() => setOrdersSubFilter('historial')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                ordersSubFilter === 'historial'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Historial ({historyOrders.length})
            </button>
          </div>
        )}
      </div>

      {loadingClientOrders ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
          Cargando informacion...
        </div>
      ) : mainFilter === 'postulantes' ? (
        incomingProposals.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-2.5">
            <div className="w-11 h-11 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
              <UserCheck className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-slate-800">
              No hay postulaciones pendientes por revisar
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Cuando un conductor envie su tarifa para alguna de tus solicitudes activas, aparecera aqui como una notificacion.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {incomingProposals.map((item) => {
              const isAccepting = processingKey === `accept-${item.id}`;
              const isRejecting = processingKey === `reject-${item.id}`;

              return (
                <div
                  key={item.id}
                  onClick={() => setSelectedProposalItem(item)}
                  className="bg-white border border-slate-200 hover:border-brand-300 rounded-xl px-4 py-3 shadow-sm transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-brand-50 text-brand-700 flex items-center justify-center font-bold text-sm shrink-0">
                      {item.driverName.charAt(0).toUpperCase()}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-slate-900 truncate">
                          {item.driverName}
                        </span>
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                          {item.driverPlate}
                        </span>
                        <span className="text-[11px] text-amber-600 font-semibold flex items-center gap-0.5">
                          <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                          {item.rating.toFixed(1)}
                        </span>
                      </div>

                      <p className="text-xs text-slate-500 truncate mt-0.5">
                        <span className="font-semibold text-slate-700">#{item.order.id}</span> ·{' '}
                        {item.order.origin} - {item.order.destination} · Llega en{' '}
                        <span className="font-medium text-slate-700">{item.estimatedTime}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                    <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200">
                      ${item.proposedPrice}
                    </span>

                    <button
                      type="button"
                      disabled={isRejecting || isAccepting}
                      onClick={(event) => handleReject(event, item.order.id, item.id)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-xs font-semibold transition-colors disabled:opacity-50"
                    >
                      {isRejecting ? '...' : 'Rechazar'}
                    </button>

                    <button
                      type="button"
                      disabled={isAccepting || isRejecting}
                      onClick={(event) => handleAccept(event, item.order.id, item.id)}
                      className="px-3 py-1.5 rounded-lg bg-brand-600 text-white hover:bg-brand-700 text-xs font-semibold transition-colors flex items-center gap-1 disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{isAccepting ? 'Aceptando...' : 'Aceptar'}</span>
                    </button>

                    <ChevronRight className="w-4 h-4 text-slate-400 hidden sm:block" />
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : displayedOrders.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-3">
          <div className="w-11 h-11 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
            <ClipboardList className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-bold text-slate-800">
            {ordersSubFilter === 'activas'
              ? 'No tienes solicitudes activas en este momento'
              : 'Aun no tienes solicitudes en tu historial'}
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {ordersSubFilter === 'activas'
              ? 'Publica una carrera urbana, mandado o encomienda para recibir ofertas de conductores.'
              : 'Aqui apareceran tus servicios completados o cancelados.'}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {displayedOrders.map((order) => {
            const badge = STATUS_STYLES[order.status] || STATUS_STYLES.pendiente;
            const proposalsCount = (order.proposals || []).length;
            const acceptedDriver =
              order.status !== 'pendiente' && order.status !== 'abierta' && proposalsCount > 0
                ? order.proposals[0]
                : null;

            return (
              <div
                key={order.id}
                onClick={() => setSelectedOrderDetail(order)}
                className="bg-white border border-slate-200 hover:border-brand-300 rounded-xl px-4 py-3 shadow-sm transition-all cursor-pointer flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                    <Navigation className="w-4 h-4 text-brand-600" />
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-slate-900">#{order.id}</span>
                      <span className="text-xs font-medium text-slate-600">
                        {order.serviceType}
                      </span>
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${badge.classes}`}
                      >
                        {badge.label}
                      </span>
                    </div>

                    <p className="text-xs text-slate-500 truncate mt-0.5">
                      {order.origin} - {order.destination}
                      {acceptedDriver ? (
                        <span className="text-blue-700 font-semibold">
                          {' '}
                          · Conductor: {acceptedDriver.driverName} (${acceptedDriver.proposedPrice})
                        </span>
                      ) : (
                        <span> · {order.createdAt}</span>
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  {(order.status === 'pendiente' || order.status === 'abierta') && (
                    <span className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-brand-50 text-brand-700">
                      {proposalsCount} {proposalsCount === 1 ? 'oferta' : 'ofertas'}
                    </span>
                  )}
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectedProposalItem && (
        <div
          onClick={() => setSelectedProposalItem(null)}
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-5 shadow-xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wide text-brand-600">
                  Detalle de Postulacion
                </span>
                <h3 className="text-base font-bold text-slate-900 mt-0.5">
                  {selectedProposalItem.driverName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProposalItem(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs bg-slate-50 p-3.5 rounded-xl border border-slate-100">
              <div>
                <span className="text-slate-400 block">Placa</span>
                <span className="font-bold text-slate-800">{selectedProposalItem.driverPlate}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Calificacion</span>
                <span className="font-bold text-slate-800 flex items-center gap-1">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  {selectedProposalItem.rating.toFixed(1)} / 5.0
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Vehiculo</span>
                <span className="font-semibold text-slate-800 flex items-center gap-1 capitalize">
                  <Bike className="w-3.5 h-3.5 text-slate-500" />
                  {selectedProposalItem.vehicleModel || selectedProposalItem.vehicle || 'Moto'}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Barrio Base</span>
                <span className="font-semibold text-slate-800">
                  {selectedProposalItem.baseBarrio || 'Sabanalarga'}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 rounded-xl p-3.5">
              <div>
                <span className="text-[11px] text-emerald-700 block">Tarifa Propuesta</span>
                <span className="text-lg font-extrabold text-emerald-800">
                  ${selectedProposalItem.proposedPrice} COP
                </span>
              </div>
              <div className="text-right">
                <span className="text-[11px] text-emerald-700 block">Tiempo de llegada</span>
                <span className="text-xs font-bold text-emerald-900">
                  {selectedProposalItem.estimatedTime}
                </span>
              </div>
            </div>

            <div className="space-y-1.5 text-xs border-t border-slate-100 pt-3">
              <p className="font-bold text-slate-800">
                Solicitud #{selectedProposalItem.order.id} ·{' '}
                {selectedProposalItem.order.serviceType}
              </p>
              <p className="text-slate-600">
                <strong className="text-slate-700">Origen:</strong>{' '}
                {selectedProposalItem.order.origin}
              </p>
              <p className="text-slate-600">
                <strong className="text-slate-700">Destino:</strong>{' '}
                {selectedProposalItem.order.destination}
              </p>
              {selectedProposalItem.order.details && (
                <p className="text-slate-600">
                  <strong className="text-slate-700">Notas:</strong>{' '}
                  {selectedProposalItem.order.details}
                </p>
              )}
              <p className="text-slate-600">
                <strong className="text-slate-700">Pago:</strong>{' '}
                {selectedProposalItem.order.payment}
              </p>
            </div>

            <div className="flex items-center gap-2.5 pt-2">
              <button
                type="button"
                disabled={processingKey === `reject-${selectedProposalItem.id}`}
                onClick={(event) =>
                  handleReject(event, selectedProposalItem.order.id, selectedProposalItem.id)
                }
                className="flex-1 py-2.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs font-bold hover:bg-rose-100 transition-colors disabled:opacity-50"
              >
                Rechazar Oferta
              </button>
              <button
                type="button"
                disabled={processingKey === `accept-${selectedProposalItem.id}`}
                onClick={(event) =>
                  handleAccept(event, selectedProposalItem.order.id, selectedProposalItem.id)
                }
                className="flex-1 py-2.5 rounded-xl bg-brand-600 text-white text-xs font-bold hover:bg-brand-700 transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Aceptar Postulacion</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedOrderDetail && (
        <div
          onClick={() => setSelectedOrderDetail(null)}
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-5 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-900">
                    #{selectedOrderDetail.id}
                  </span>
                  <span className="text-xs font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                    {selectedOrderDetail.serviceType}
                  </span>
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                      (STATUS_STYLES[selectedOrderDetail.status] || STATUS_STYLES.pendiente).classes
                    }`}
                  >
                    {(STATUS_STYLES[selectedOrderDetail.status] || STATUS_STYLES.pendiente).label}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Publicado: {selectedOrderDetail.createdAt}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrderDetail(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs bg-slate-50 p-3.5 rounded-xl border border-slate-100">
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <span className="text-slate-400 block">Origen</span>
                  <span className="font-semibold text-slate-800">{selectedOrderDetail.origin}</span>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <Navigation className="w-4 h-4 text-brand-600 shrink-0 mt-0.5" />
                <div>
                  <span className="text-slate-400 block">Destino</span>
                  <span className="font-semibold text-slate-800">
                    {selectedOrderDetail.destination}
                  </span>
                </div>
              </div>
              {selectedOrderDetail.details && (
                <div className="pt-1 border-t border-slate-200">
                  <span className="text-slate-400 block">Notas adicionales</span>
                  <span className="text-slate-700">{selectedOrderDetail.details}</span>
                </div>
              )}
              <div className="pt-1 border-t border-slate-200 flex items-center gap-1.5 text-slate-600">
                <Wallet className="w-3.5 h-3.5 text-slate-400" />
                <span>Forma de pago:</span>
                <strong className="text-slate-800">{selectedOrderDetail.payment}</strong>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-800">
                {selectedOrderDetail.status === 'pendiente' ||
                selectedOrderDetail.status === 'abierta'
                  ? `Ofertas recibidas (${(selectedOrderDetail.proposals || []).length})`
                  : 'Conductor asignado'}
              </h4>

              {(selectedOrderDetail.proposals || []).length === 0 ? (
                <p className="text-xs text-slate-500 bg-slate-50 p-3 rounded-xl border border-dashed border-slate-200">
                  Sin ofertas registradas para esta solicitud.
                </p>
              ) : (
                <div className="space-y-2">
                  {(selectedOrderDetail.proposals || []).map((proposal) => {
                    const isPendingOrder =
                      selectedOrderDetail.status === 'pendiente' ||
                      selectedOrderDetail.status === 'abierta';
                    const waUrl = buildDriverWhatsappUrl(proposal, selectedOrderDetail);

                    return (
                      <div
                        key={proposal.id}
                        className="border border-slate-200 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                      >
                        <div>
                          <p className="text-xs font-bold text-slate-900">
                            {proposal.driverName} ·{' '}
                            <span className="text-slate-600">{proposal.driverPlate}</span>
                          </p>
                          <p className="text-[11px] text-slate-500">
                            Tarifa:{' '}
                            <strong className="text-emerald-700">${proposal.proposedPrice}</strong>{' '}
                            · Llega en {proposal.estimatedTime}
                          </p>
                        </div>

                        {isPendingOrder ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={(event) =>
                                handleReject(event, selectedOrderDetail.id, proposal.id)
                              }
                              className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-rose-50 hover:text-rose-700"
                            >
                              Rechazar
                            </button>
                            <button
                              type="button"
                              onClick={(event) =>
                                handleAccept(event, selectedOrderDetail.id, proposal.id)
                              }
                              className="px-3 py-1.5 rounded-lg bg-brand-600 text-white text-xs font-semibold hover:bg-brand-700"
                            >
                              Aceptar
                            </button>
                          </div>
                        ) : (
                          waUrl && (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 inline-flex items-center gap-1.5 self-start sm:self-auto"
                            >
                              <Phone className="w-3.5 h-3.5" />
                              <span>WhatsApp</span>
                            </a>
                          )
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {(selectedOrderDetail.status === 'pendiente' ||
              selectedOrderDetail.status === 'abierta') && (
              <div className="pt-2 border-t border-slate-100 flex justify-end">
                <button
                  type="button"
                  disabled={processingKey === `cancel-${selectedOrderDetail.id}`}
                  onClick={(event) => handleCancelOrder(event, selectedOrderDetail.id)}
                  className="px-4 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs font-semibold hover:bg-rose-100 transition-colors flex items-center gap-1.5 disabled:opacity-50"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Cancelar Solicitud</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}