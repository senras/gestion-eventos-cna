import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, CreditCard, Upload } from 'lucide-react';
import { apiRequest, uploadFile } from '../api/client';
import type { EventItem, RegistrationItem } from '../api/types';
import { FormRenderer } from '../components/form-renderer/FormRenderer';
import { useAuth } from '../context/AuthContext';

export function EventEnrollPage() {
  const { eventId } = useParams<{ eventId: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [event, setEvent] = useState<EventItem | null>(null);
  const [selectedProfileId, setSelectedProfileId] = useState<string>('');
  const [answers, setAnswers] = useState<Record<string, unknown>>({});

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Post-registration payment step (if pending_payment)
  const [createdReg, setCreatedReg] = useState<RegistrationItem | null>(null);
  const [selectedPmId, setSelectedPmId] = useState<string>('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [reference, setReference] = useState('');
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    if (!eventId) return;
    apiRequest<EventItem>(`/events/${eventId}`)
      .then((ev) => {
        setEvent(ev);
        if (ev.profiles.length > 0) {
          setSelectedProfileId(ev.profiles[0].id);
        }
        const activePm = ev.payment_methods.find((pm) => pm.is_active);
        if (activePm) setSelectedPmId(activePm.id);
      })
      .finally(() => setLoading(false));
  }, [eventId]);

  const selectedProfile = event?.profiles.find((p) => p.id === selectedProfileId) || null;
  const selectedPm = event?.payment_methods.find((pm) => pm.id === selectedPmId) || null;

  const handleEnrollSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!event || !selectedProfile) return;
    if (!user) {
      navigate('/login');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const reg = await apiRequest<RegistrationItem>(`/events/${event.id}/registrations`, {
        method: 'POST',
        body: JSON.stringify({
          profile_id: selectedProfile.id,
          answers_json: answers,
        }),
      });
      setCreatedReg(reg);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al enviar inscripción');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createdReg || !selectedPmId) return;
    setError(null);
    setPaying(true);
    try {
      let receiptFileId: string | null = null;
      if (receiptFile) {
        const up = await uploadFile(receiptFile, 'payment_receipt', createdReg.id);
        receiptFileId = up.id;
      }
      await apiRequest(`/registrations/${createdReg.id}/payments`, {
        method: 'POST',
        body: JSON.stringify({
          payment_method_id: selectedPmId,
          external_reference: reference || null,
          receipt_file_id: receiptFileId,
        }),
      });
      navigate('/my-registrations');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error enviando comprobante');
    } finally {
      setPaying(false);
    }
  };

  if (loading) return <div className="py-12 text-center text-sm text-slate-500">Cargando formulario...</div>;
  if (!event) return <div className="py-12 text-center text-sm text-red-600">Evento no encontrado.</div>;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-indigo-600">
        <ArrowLeft className="h-4 w-4" />
        Volver a eventos
      </Link>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        {typeof event.config_json?.banner_image === 'string' && event.config_json.banner_image ? (
          <img
            src={event.config_json.banner_image}
            alt={`Banner de ${event.title}`}
            className="h-44 w-full object-cover sm:h-52"
          />
        ) : (
          <div className="h-2.5 bg-indigo-600" />
        )}
        <div className="p-6">
          <h1 className="text-xl font-bold text-slate-900">{event.title}</h1>
          {event.description && <p className="mt-1 whitespace-pre-line text-sm text-slate-600">{event.description}</p>}
        </div>
      </div>

      {!user && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          Para inscribirte a este evento, primero{' '}
          <Link to="/login" className="font-semibold underline">
            iniciá sesión o creá una cuenta
          </Link>
          .
        </div>
      )}

      {user?.global_role === 'admin' && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-5 text-sm text-indigo-900 space-y-3">
          <p className="font-medium">
            Los usuarios administradores solo administran eventos y no realizan inscripciones.
          </p>
          <Link
            to={`/events/${event.id}/manage`}
            className="inline-block rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            Ir a gestionar este evento
          </Link>
        </div>
      )}

      {user?.global_role !== 'admin' && (createdReg ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-5">
          <div className="flex items-center gap-3 text-emerald-700">
            <CheckCircle2 className="h-7 w-7" />
            <div>
              <h2 className="text-lg font-bold">Inscripción registrada para {createdReg.participant_full_name}</h2>
              <p className="text-sm text-slate-600">
                Estado actual: <span className="font-semibold">{createdReg.status}</span>
              </p>
            </div>
          </div>

          {createdReg.status === 'pending_payment' && event.payment_methods.length > 0 ? (
            <form onSubmit={handlePaymentSubmit} className="space-y-4 border-t border-slate-100 pt-4">
              <h3 className="flex items-center gap-2 text-base font-semibold text-slate-800">
                <CreditCard className="h-5 w-5 text-indigo-600" />
                Informar Pago / Subir Comprobante
              </h3>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {event.payment_methods
                  .filter((pm) => pm.is_active)
                  .map((pm) => (
                    <label
                      key={pm.id}
                      className={`cursor-pointer rounded-xl border p-3 text-sm ${
                        selectedPmId === pm.id ? 'border-indigo-600 bg-indigo-50/50' : 'border-slate-200'
                      }`}
                    >
                      <input
                        type="radio"
                        name="pm"
                        value={pm.id}
                        checked={selectedPmId === pm.id}
                        onChange={() => setSelectedPmId(pm.id)}
                        className="mr-2"
                      />
                      <span className="font-semibold">{pm.display_name}</span>
                    </label>
                  ))}
              </div>

              {selectedPm && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700 space-y-1">
                  {selectedPm.config_json.alias && (
                    <p>
                      <strong>Alias:</strong> <code>{selectedPm.config_json.alias}</code>
                    </p>
                  )}
                  {selectedPm.config_json.cbu && (
                    <p>
                      <strong>CBU:</strong> <code>{selectedPm.config_json.cbu}</code>
                    </p>
                  )}
                  {selectedPm.config_json.titular && (
                    <p>
                      <strong>Titular:</strong> {selectedPm.config_json.titular}
                    </p>
                  )}
                  {selectedPm.config_json.instructions && <p className="text-xs text-slate-500">{selectedPm.config_json.instructions}</p>}
                </div>
              )}

              {selectedPm?.provider === 'manual_transfer' && (
                <>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">
                      Comprobante de transferencia (PDF o Imagen)
                    </label>
                    <input
                      type="file"
                      required
                      accept="image/jpeg,image/png,application/pdf"
                      onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
                      className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-indigo-600 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">Nro. de referencia / operación (opcional)</label>
                    <input
                      type="text"
                      value={reference}
                      onChange={(e) => setReference(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </>
              )}

              {error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}

              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={paying}
                  className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  <Upload className="h-4 w-4" />
                  {paying ? 'Enviando...' : 'Enviar comprobante'}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/my-registrations')}
                  className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700"
                >
                  Subir más tarde
                </button>
              </div>
            </form>
          ) : (
            <div className="flex gap-3 pt-2">
              <Link
                to="/my-registrations"
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Ver mis inscripciones y QR
              </Link>
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={handleEnrollSubmit} className="space-y-6">
          {/* Profile selector */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <label className="mb-2 block text-sm font-semibold text-slate-800">1. Elegí el perfil de inscripción</label>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {event.profiles.map((prof) => (
                <label
                  key={prof.id}
                  className={`cursor-pointer rounded-xl border p-3.5 transition ${
                    selectedProfileId === prof.id ? 'border-indigo-600 bg-indigo-50/50' : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="profile"
                        checked={selectedProfileId === prof.id}
                        onChange={() => {
                          setSelectedProfileId(prof.id);
                          setAnswers({});
                        }}
                      />
                      <span className="font-semibold text-slate-900">{prof.name}</span>
                    </div>
                    <span className="text-xs font-bold text-indigo-700">
                      {Number(prof.price_amount) > 0 ? `$${prof.price_amount} ${prof.price_currency}` : 'Gratuito'}
                    </span>
                  </div>
                  {prof.description && <p className="mt-1 pl-6 text-xs text-slate-500">{prof.description}</p>}
                </label>
              ))}
            </div>
          </div>

          {/* Dynamic conditional form */}
          {selectedProfile && (
            <FormRenderer
              schema={selectedProfile.form_schema_json}
              answers={answers}
              onChange={setAnswers}
              disabled={!user}
            />
          )}

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={!user || submitting}
              className="rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-50"
            >
              {submitting ? 'Enviando inscripción...' : 'Confirmar inscripción'}
            </button>
          </div>
        </form>
      ))}
    </div>
  );
}
