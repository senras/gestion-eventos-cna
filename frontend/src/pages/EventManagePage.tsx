import { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, FileSpreadsheet, FileText, QrCode, Users, Wrench, XCircle } from 'lucide-react';
import { apiFetchBlob, apiRequest } from '../api/client';
import type { EventItem, FormSchema, RegistrationItem } from '../api/types';
import { FormBuilder } from '../components/form-builder/FormBuilder';
import { QrScannerPanel } from '../components/qr-scanner/QrScannerPanel';
import { useAuth } from '../context/AuthContext';

export function EventManagePage() {
  const { eventId } = useParams<{ eventId: string }>();
  const { user } = useAuth();
  const isAdmin = user?.global_role === 'admin';
  const isStaffOnEvent = Boolean(eventId && user?.staff_event_ids?.includes(eventId));
  const canAccessManage = isAdmin || isStaffOnEvent;

  const [event, setEvent] = useState<EventItem | null>(null);
  const [registrations, setRegistrations] = useState<RegistrationItem[]>([]);
  const [tab, setTab] = useState<'builder' | 'registrations' | 'checkin'>(isAdmin ? 'builder' : 'checkin');
  const [selectedProfileId, setSelectedProfileId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const loadAll = async () => {
    if (!eventId || !canAccessManage) return;
    setLoading(true);
    try {
      const [ev, regs] = await Promise.all([
        apiRequest<EventItem>(`/events/${eventId}`),
        apiRequest<RegistrationItem[]>(`/events/${eventId}/registrations`),
      ]);
      setEvent(ev);
      setRegistrations(regs);
      if (!selectedProfileId && ev.profiles.length > 0) {
        setSelectedProfileId(ev.profiles[0].id);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (canAccessManage) {
      void loadAll();
    }
  }, [eventId, canAccessManage]);

  if (!canAccessManage) {
    return <Navigate to="/" replace />;
  }

  const handleReviewPayment = async (paymentId: string, action: 'approve' | 'reject') => {
    setActionMsg(null);
    await apiRequest(`/payments/${paymentId}/review`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    });
    setActionMsg(action === 'approve' ? 'Pago aprobado: inscripción confirmada y QR generado.' : 'Comprobante rechazado.');
    await loadAll();
  };

  const handleReviewReg = async (regId: string, action: 'approve' | 'reject') => {
    if (!eventId) return;
    await apiRequest(`/events/${eventId}/registrations/${regId}/review`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    });
    await loadAll();
  };

  const handleViewFile = async (fileId: string) => {
    const blob = await apiFetchBlob(`/files/${fileId}`);
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleDownloadExcel = async () => {
    if (!event) return;
    const blob = await apiFetchBlob(`/events/${event.id}/export/xlsx`);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `inscripciones-${event.slug}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveSchema = async (schema: FormSchema) => {
    if (!event || !selectedProfileId) return;
    await apiRequest(`/events/${event.id}/profiles/${selectedProfileId}`, {
      method: 'PATCH',
      body: JSON.stringify({ form_schema_json: schema }),
    });
    await loadAll();
  };

  const handleSaveHeader = async (header: {
    title: string;
    description: string;
    bannerImage: string | null;
  }) => {
    if (!event) return;
    await apiRequest(`/events/${event.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        title: header.title,
        description: header.description,
        config_json: {
          ...event.config_json,
          banner_image: header.bannerImage,
        },
      }),
    });
    await loadAll();
  };

  if (loading) return <div className="py-12 text-center text-sm text-slate-500">Cargando panel del evento...</div>;
  if (!event) return <div className="py-12 text-center text-sm text-red-600">Evento no encontrado.</div>;

  const selectedProfile = event.profiles.find((p) => p.id === selectedProfileId);

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link to="/" className="mb-1 inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-indigo-600">
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver a eventos
          </Link>
          <h1 className="text-2xl font-bold text-slate-900">{event.title}</h1>
        </div>
      </div>

      {/* Tabs: 1° Editor, 2° Respuestas, 3° Check-in */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2.5">
        {isAdmin && (
          <>
            <button
              type="button"
              onClick={() => setTab('builder')}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold ${
                tab === 'builder' ? 'bg-indigo-600 text-white' : 'bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Wrench className="h-4 w-4" />
              Editor
            </button>
            <button
              type="button"
              onClick={() => setTab('registrations')}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold ${
                tab === 'registrations' ? 'bg-indigo-600 text-white' : 'bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Users className="h-4 w-4" />
              Respuestas ({registrations.length})
            </button>
          </>
        )}
        <button
          type="button"
          onClick={() => setTab('checkin')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold ${
            tab === 'checkin' ? 'bg-indigo-600 text-white' : 'bg-white text-slate-700 hover:bg-slate-100'
          }`}
        >
          <QrCode className="h-4 w-4" />
          Check-in
        </button>
      </div>

      {actionMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800">
          {actionMsg}
        </div>
      )}

      {tab === 'registrations' && isAdmin && (
        <div className="space-y-4">
          {/* Google Forms-style Responses Header Card */}
          <div className="overflow-hidden rounded-lg border border-slate-200 border-t-[6px] border-t-indigo-600 bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-normal text-slate-900">
                  {registrations.length} {registrations.length === 1 ? 'respuesta' : 'respuestas'}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Inscripciones recibidas • Revisión de comprobantes y exportación
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadExcel}
                className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-[#188038] transition hover:bg-[#E6F4EA]"
              >
                <FileSpreadsheet className="h-5 w-5 text-[#188038]" />
                Exportar Excel (.xlsx)
              </button>
            </div>
          </div>

          {/* Original Registrations Table */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="py-2 pr-4">Participante</th>
                    <th className="py-2 pr-4">Perfil</th>
                    <th className="py-2 pr-4">Cargado por</th>
                    <th className="py-2 pr-4">Estado</th>
                    <th className="py-2 pr-4">Comprobante / Pago</th>
                    <th className="py-2 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {registrations.map((reg) => {
                    const latestPayment = reg.payments[reg.payments.length - 1];
                    return (
                      <tr key={reg.id}>
                        <td className="py-3 pr-4">
                          <div className="font-semibold text-slate-900">{reg.participant_full_name}</div>
                          <div className="text-xs text-slate-500">{reg.participant_email || reg.participant_doc_id || ''}</div>
                        </td>
                        <td className="py-3 pr-4 text-slate-600">{reg.profile_name}</td>
                        <td className="py-3 pr-4 text-xs text-slate-500">{reg.managed_by_name}</td>
                        <td className="py-3 pr-4">
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                            {reg.status}
                          </span>
                        </td>
                        <td className="py-3 pr-4">
                          {latestPayment ? (
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-medium text-slate-700">
                                {latestPayment.status} (${latestPayment.amount})
                              </span>
                              {latestPayment.receipt_file_id && (
                                <button
                                  type="button"
                                  onClick={() => handleViewFile(latestPayment.receipt_file_id!)}
                                  className="inline-flex items-center gap-1 rounded bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
                                >
                                  <FileText className="h-3.5 w-3.5" />
                                  Ver comprobante
                                </button>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">Sin pago enviado</span>
                          )}
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex gap-1.5">
                            {latestPayment && latestPayment.status === 'submitted_receipt' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleReviewPayment(latestPayment.id, 'approve')}
                                  className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  Aprobar pago
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleReviewPayment(latestPayment.id, 'reject')}
                                  className="inline-flex items-center gap-1 rounded-md bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-700"
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                  Rechazar
                                </button>
                              </>
                            )}
                            {reg.status === 'pending_approval' && !latestPayment && (
                              <button
                                type="button"
                                onClick={() => handleReviewReg(reg.id, 'approve')}
                                className="rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                              >
                                Confirmar
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'builder' && isAdmin && selectedProfile && (
        <FormBuilder
          key={selectedProfile.id}
          initialSchema={selectedProfile.form_schema_json}
          onSave={handleSaveSchema}
          profiles={event.profiles}
          selectedProfileId={selectedProfileId}
          onSelectProfile={setSelectedProfileId}
          eventHeader={{
            title: event.title,
            description: event.description,
            bannerImage: (event.config_json?.banner_image as string | null | undefined) || null,
          }}
          onSaveHeader={handleSaveHeader}
        />
      )}

      {tab === 'checkin' && (
        <QrScannerPanel
          eventId={event.id}
          registrations={registrations}
          onCheckinSuccess={loadAll}
        />
      )}
    </div>
  );
}
