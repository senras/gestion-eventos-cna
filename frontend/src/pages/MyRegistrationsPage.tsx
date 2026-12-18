import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Edit3, QrCode, Upload, X } from 'lucide-react';
import { apiFetchBlob, apiRequest, uploadFile } from '../api/client';
import type { EventItem, RegistrationItem } from '../api/types';
import { FormRenderer } from '../components/form-renderer/FormRenderer';

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  confirmed: { label: 'Confirmada', cls: 'bg-emerald-100 text-emerald-700' },
  pending_payment: { label: 'Pendiente de pago', cls: 'bg-amber-100 text-amber-800' },
  pending_approval: { label: 'Pendiente de aprobación', cls: 'bg-blue-100 text-blue-700' },
  rejected: { label: 'Rechazada', cls: 'bg-red-100 text-red-700' },
};

export function MyRegistrationsPage() {
  const [registrations, setRegistrations] = useState<RegistrationItem[]>([]);
  const [loading, setLoading] = useState(true);

  // QR modal
  const [qrModal, setQrModal] = useState<{ reg: RegistrationItem; imgUrl: string } | null>(null);

  // Edit modal
  const [editingReg, setEditingReg] = useState<RegistrationItem | null>(null);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [editAnswers, setEditAnswers] = useState<Record<string, unknown>>({});
  const [savingEdit, setSavingEdit] = useState(false);

  // Receipt upload modal
  const [payingReg, setPayingReg] = useState<RegistrationItem | null>(null);
  const [payingEvent, setPayingEvent] = useState<EventItem | null>(null);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [reference, setReference] = useState('');
  const [uploadingPay, setUploadingPay] = useState(false);

  const load = () => {
    setLoading(true);
    apiRequest<RegistrationItem[]>('/my/registrations')
      .then(setRegistrations)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const openQr = async (reg: RegistrationItem) => {
    const blob = await apiFetchBlob(`/registrations/${reg.id}/qr`);
    const url = URL.createObjectURL(blob);
    setQrModal({ reg, imgUrl: url });
  };

  const openEdit = async (reg: RegistrationItem) => {
    const ev = await apiRequest<EventItem>(`/events/${reg.event_id}`);
    setEditingEvent(ev);
    setEditingReg(reg);
    setEditAnswers(reg.answers_json || {});
  };

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingReg) return;
    setSavingEdit(true);
    try {
      await apiRequest(`/registrations/${editingReg.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          answers_json: editAnswers,
        }),
      });
      setEditingReg(null);
      load();
    } finally {
      setSavingEdit(false);
    }
  };

  const openPay = async (reg: RegistrationItem) => {
    const ev = await apiRequest<EventItem>(`/events/${reg.event_id}`);
    setPayingEvent(ev);
    setPayingReg(reg);
    setReceiptFile(null);
    setReference('');
  };

  const submitPay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingReg || !payingEvent || !receiptFile) return;
    const pm = payingEvent.payment_methods.find((m) => m.provider === 'manual_transfer' && m.is_active)
      || payingEvent.payment_methods[0];
    if (!pm) return;
    setUploadingPay(true);
    try {
      const up = await uploadFile(receiptFile, 'payment_receipt', payingReg.id);
      await apiRequest(`/registrations/${payingReg.id}/payments`, {
        method: 'POST',
        body: JSON.stringify({
          payment_method_id: pm.id,
          external_reference: reference || null,
          receipt_file_id: up.id,
        }),
      });
      setPayingReg(null);
      load();
    } finally {
      setUploadingPay(false);
    }
  };

  const editProfile = editingEvent?.profiles.find((p) => p.id === editingReg?.profile_id);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Mis Inscripciones</h1>
          <p className="text-sm text-slate-600">
            Consultá el estado de tus inscripciones, subí comprobantes y descargá tu credencial QR.
          </p>
        </div>
        <Link to="/" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
          Nueva inscripción
        </Link>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">Cargando inscripciones...</div>
      ) : registrations.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Todavía no tenés inscripciones registradas.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {registrations.map((reg) => {
            const badge = STATUS_BADGE[reg.status] || { label: reg.status, cls: 'bg-slate-100 text-slate-700' };
            return (
              <div key={reg.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium text-indigo-600">{reg.event_title}</p>
                    <h2 className="text-lg font-bold text-slate-900">{reg.participant_full_name}</h2>
                    <p className="text-xs text-slate-500">
                      Perfil: {reg.profile_name} {reg.participant_doc_id ? `• Doc: ${reg.participant_doc_id}` : ''}
                    </p>
                  </div>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.cls}`}>{badge.label}</span>
                </div>

                {reg.checked_in_at && (
                  <div className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" />
                    Acreditado en el evento ({new Date(reg.checked_in_at).toLocaleString()})
                  </div>
                )}

                <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => openEdit(reg)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Editar datos
                  </button>

                  {reg.status === 'pending_payment' && (
                    <button
                      type="button"
                      onClick={() => openPay(reg)}
                      className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-600"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Subir comprobante
                    </button>
                  )}

                  {reg.status === 'confirmed' && reg.qr_token && (
                    <button
                      type="button"
                      onClick={() => openQr(reg)}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-700"
                    >
                      <QrCode className="h-3.5 w-3.5" />
                      Ver credencial QR
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* QR Modal */}
      {qrModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-xl">
            <div className="mb-2 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  URL.revokeObjectURL(qrModal.imgUrl);
                  setQrModal(null);
                }}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <h3 className="text-lg font-bold text-slate-900">{qrModal.reg.participant_full_name}</h3>
            <p className="mb-4 text-xs text-slate-500">{qrModal.reg.event_title}</p>
            <img src={qrModal.imgUrl} alt="QR Credencial" className="mx-auto h-52 w-52 rounded-xl border border-slate-200 p-2" />
            <p className="mt-3 text-[11px] text-slate-400">Código de credencial:</p>
            <code className="mt-1 block break-all rounded bg-slate-100 px-2 py-1 text-xs text-slate-700">
              {qrModal.reg.qr_token}
            </code>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editingReg && editProfile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4">
          <div className="my-8 w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-slate-900">Editar inscripción: {editingReg.participant_full_name}</h3>
              <button type="button" onClick={() => setEditingReg(null)} className="rounded p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={saveEdit} className="space-y-4">
              <FormRenderer
                schema={editProfile.form_schema_json}
                answers={editAnswers}
                onChange={setEditAnswers}
              />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setEditingReg(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  {savingEdit ? 'Guardando...' : 'Guardar cambios'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Receipt Modal */}
      {payingReg && payingEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Subir Comprobante de Pago</h3>
              <button type="button" onClick={() => setPayingReg(null)} className="rounded p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={submitPay} className="space-y-4">
              <input
                type="file"
                required
                accept="image/jpeg,image/png,application/pdf"
                onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
                className="block w-full text-sm text-slate-600"
              />
              <input
                type="text"
                placeholder="Nro. de referencia (opcional)"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={uploadingPay}
                className="w-full rounded-lg bg-indigo-600 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                {uploadingPay ? 'Subiendo...' : 'Enviar comprobante'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
