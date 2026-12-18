import { useState } from 'react';
import { ChevronUp, Eye, Palette } from 'lucide-react';
import { Design2SplitWizard } from './Design2SplitWizard';
import { Design4EditorialNikkei } from './Design4EditorialNikkei';
import { type DesignId, useDesignLabData } from './useDesignLabData';

const DESIGN_TABS: { id: DesignId; label: string }[] = [
  { id: 'classic', label: 'App Base Etapa 1' },
  { id: 'wizard', label: '1. Wizard Split' },
  { id: 'editorial', label: '2. Institucional Nikkei' },
];

export function DesignSwitcherShell({ classicApp }: { classicApp: React.ReactNode }) {
  const [design, setDesign] = useState<DesignId>('classic');
  const [minimized, setMinimized] = useState(false);
  const lab = useDesignLabData();

  return (
    <div className="min-h-screen">
      {/* Toast Notification from Design Lab actions */}
      {lab.toast && (
        <div className="fixed right-4 bottom-4 z-50 max-w-sm rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-xs font-medium text-white shadow-xl">
          {lab.toast}
        </div>
      )}

      {/* Collapsible Top Design Switcher Bar */}
      {minimized ? (
        <button
          type="button"
          onClick={() => setMinimized(false)}
          className="fixed right-4 top-3 z-50 inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white shadow-lg hover:bg-indigo-600"
        >
          <Palette className="h-3.5 w-3.5 text-indigo-300" />
          Cambiar Diseño
        </button>
      ) : (
        <div className="sticky top-0 z-40 border-b border-slate-800 bg-slate-950 px-3 py-2 text-white shadow-md">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              <span className="mr-1.5 inline-flex items-center gap-1.5 text-xs font-bold text-indigo-400">
                <Palette className="h-4 w-4" />
                Diseños:
              </span>
              {DESIGN_TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setDesign(t.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    design === t.id
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`hidden sm:inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  lab.backendLive ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
                }`}
              >
                {lab.backendLive ? 'API SQLite Conectada' : 'Demo Interactiva Local'}
              </span>

              {lab.backendLive && (
                <select
                  value={lab.user?.email || ''}
                  onChange={(e) => {
                    if (e.target.value) void lab.switchDemoRole(e.target.value);
                  }}
                  className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-200"
                >
                  <option value="">Rol JWT rápido...</option>
                  <option value="participante@asociacion.org">Rol: Participante</option>
                  <option value="admin@asociacion.org">Rol: Admin</option>
                </select>
              )}

              <button
                type="button"
                onClick={() => setMinimized(true)}
                className="inline-flex items-center gap-1 rounded-md border border-slate-800 bg-slate-900 px-2 py-1 text-[11px] text-slate-400 hover:text-white"
                title="Ocultar barra para ver pantalla limpia"
              >
                <Eye className="h-3 w-3" /> <ChevronUp className="h-3 w-3" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Render Selected Design */}
      {design === 'classic' && classicApp}
      {design === 'wizard' && <Design2SplitWizard lab={lab} />}
      {design === 'editorial' && <Design4EditorialNikkei lab={lab} />}
    </div>
  );
}
