import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, CameraOff, CheckCircle2, AlertTriangle, Search, X } from 'lucide-react';
import { apiRequest } from '../../api/client';
import type { CheckinResponse, RegistrationItem } from '../../api/types';

interface QrScannerPanelProps {
  eventId: string;
  registrations: RegistrationItem[];
  onCheckinSuccess: () => void;
}

export function QrScannerPanel({ eventId, registrations, onCheckinSuccess }: QrScannerPanelProps) {
  const [cameraActive, setCameraActive] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [result, setResult] = useState<{ type: 'ok' | 'warn' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const lastScannedRef = useRef<string>('');

  const submitQrToken = async (token: string) => {
    const clean = token.trim();
    if (!clean || busy) return;
    setBusy(true);
    setResult(null);
    try {
      const res = await apiRequest<CheckinResponse>(`/events/${eventId}/checkin`, {
        method: 'POST',
        body: JSON.stringify({ qr_token: clean }),
      });
      setResult({
        type: res.status === 'checked_in' ? 'ok' : 'warn',
        text: res.message,
      });
      onCheckinSuccess();
    } catch (err) {
      setResult({
        type: 'err',
        text: err instanceof Error ? err.message : 'Error validando QR',
      });
    } finally {
      setBusy(false);
    }
  };

  const stopCamera = async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        scannerRef.current.clear();
      } catch {
        // ignore cleanup errors
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  };

  const startCamera = async () => {
    setResult(null);
    try {
      const scanner = new Html5Qrcode('qr-reader-container');
      scannerRef.current = scanner;
      setCameraActive(true);
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          if (decodedText !== lastScannedRef.current) {
            lastScannedRef.current = decodedText;
            void submitQrToken(decodedText);
            setTimeout(() => {
              lastScannedRef.current = '';
            }, 3000);
          }
        },
        () => {}
      );
    } catch (err) {
      setCameraActive(false);
      setResult({
        type: 'err',
        text: 'No se pudo acceder a la cámara. Podés acreditar participantes directamente desde la lista de asistencia.',
      });
    }
  };

  useEffect(() => {
    return () => {
      void stopCamera();
    };
  }, []);

  const checkedInCount = registrations.filter((r) => Boolean(r.checked_in_at)).length;

  const normalizeText = (value: string) =>
    value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();

  const normalizedQuery = normalizeText(searchQuery.trim());
  const filteredRegistrations = normalizedQuery
    ? registrations.filter((reg) => {
        const haystack = normalizeText(`${reg.participant_full_name} ${reg.participant_doc_id || ''}`);
        return haystack.includes(normalizedQuery);
      })
    : registrations;

  return (
    <div className="space-y-6">
      {/* Camera Scanner */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-base font-semibold text-slate-800">
            <Camera className="h-5 w-5 text-indigo-600" />
            Lector QR por Cámara
          </h3>
          {!cameraActive ? (
            <button
              type="button"
              onClick={startCamera}
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Activar cámara
            </button>
          ) : (
            <button
              type="button"
              onClick={stopCamera}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-300"
            >
              <CameraOff className="h-3.5 w-3.5" />
              Detener
            </button>
          )}
        </div>
        <div
          id="qr-reader-container"
          className="flex min-h-[240px] items-center justify-center overflow-hidden rounded-lg border border-dashed border-slate-300 bg-slate-50 text-xs text-slate-400"
        >
          {!cameraActive && 'Hacé clic en "Activar cámara" para escanear credenciales QR en vivo.'}
        </div>

        {result && (
          <div
            className={`mt-4 flex items-center gap-2 rounded-lg border px-4 py-3 text-sm font-medium ${
              result.type === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : result.type === 'warn'
                  ? 'border-amber-200 bg-amber-50 text-amber-800'
                  : 'border-red-200 bg-red-50 text-red-800'
            }`}
          >
            {result.type === 'ok' ? (
              <CheckCircle2 className="h-5 w-5 shrink-0" />
            ) : (
              <AlertTriangle className="h-5 w-5 shrink-0" />
            )}
            <span>{result.text}</span>
          </div>
        )}
      </div>

      {/* Attendance List */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h3 className="text-base font-semibold text-slate-800">Lista de Asistencia en Tiempo Real</h3>
            <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
              Acreditados: {checkedInCount} / {registrations.filter((r) => r.status === 'confirmed').length} confirmados
            </span>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por nombre, apellido o DNI..."
              className="w-full rounded-lg border border-slate-300 py-1.5 pr-8 pl-9 text-sm focus:border-indigo-500 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                title="Limpiar búsqueda"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="py-2 pr-4">Participante</th>
                <th className="py-2 pr-4">DNI / Doc</th>
                <th className="py-2 pr-4">Perfil</th>
                <th className="py-2 pr-4">Estado</th>
                <th className="py-2 pr-4">Asistencia</th>
                <th className="py-2 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRegistrations.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-sm text-slate-500">
                    {searchQuery
                      ? `No se encontraron participantes que coincidan con "${searchQuery}".`
                      : 'Todavía no hay participantes registrados en este evento.'}
                  </td>
                </tr>
              ) : (
                filteredRegistrations.map((reg) => (
                <tr key={reg.id}>
                  <td className="py-2.5 pr-4 font-medium text-slate-800">{reg.participant_full_name}</td>
                  <td className="py-2.5 pr-4 text-slate-600">{reg.participant_doc_id || '-'}</td>
                  <td className="py-2.5 pr-4 text-slate-600">{reg.profile_name}</td>
                  <td className="py-2.5 pr-4">
                    <span
                      className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${
                        reg.status === 'confirmed'
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-amber-100 text-amber-700'
                      }`}
                    >
                      {reg.status === 'confirmed' ? 'Confirmada' : reg.status}
                    </span>
                  </td>
                  <td className="py-2.5 pr-4">
                    {reg.checked_in_at ? (
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                        <CheckCircle2 className="h-4 w-4" />
                        Presente ({new Date(reg.checked_in_at).toLocaleTimeString()})
                      </span>
                    ) : (
                      <span className="text-slate-400">Pendiente</span>
                    )}
                  </td>
                  <td className="py-2.5 text-right">
                    {reg.status === 'confirmed' && !reg.checked_in_at && reg.qr_token && (
                      <button
                        type="button"
                        onClick={() => submitQrToken(reg.qr_token!)}
                        className="rounded-md bg-slate-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-slate-700"
                      >
                        Acreditar
                      </button>
                    )}
                  </td>
                </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
