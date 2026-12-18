import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Check,
  CheckCircle2,
  FileSpreadsheet,
  LogOut,
  MapPin,
  Plane,
  Plus,
  QrCode,
  Search,
  Settings,
  Ticket,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { FormBuilder } from '../components/form-builder/FormBuilder';
import { isFieldVisible, isSectionVisible } from '../components/form-renderer/FormRenderer';
import { ModernSelect } from '../components/ui/ModernSelect';
import { CnaLogo } from './CnaLayout';
import type { DesignLabController } from './useDesignLabData';

type WizardMode = 'catalog' | 'wizard' | 'my_registrations' | 'manage';
type ManageTab = 'builder' | 'registrations' | 'checkin';

export function Design2SplitWizard({ lab }: { lab: DesignLabController }) {
  const [mode, setMode] = useState<WizardMode>('catalog');
  const [manageTab, setManageTab] = useState<ManageTab>('builder');
  const [stepIdx, setStepIdx] = useState(0);
  const [qrInput, setQrInput] = useState('');
  const [checkinSearch, setCheckinSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newLocation, setNewLocation] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [creating, setCreating] = useState(false);

  const { activeEvent, activeProfile, answers, setAnswer, registrations, isAdmin, isStaff } = lab;
  if (!activeEvent || !activeProfile) return null;

  const isPrivileged = isAdmin || isStaff;

  const visibleSections = activeProfile.form_schema_json.sections.filter(
    (sec) => isSectionVisible(sec, answers) && sec.fields.some((f) => isFieldVisible(f, answers))
  );
  const totalSteps = visibleSections.length + 1;
  const clampedStep = Math.min(stepIdx, totalSteps - 1);
  const currentSection = clampedStep < visibleSections.length ? visibleSections[clampedStep] : null;
  const progressPct = Math.round(((clampedStep + 1) / totalSteps) * 100);

  const liveName = String(answers.nombre_completo || answers.nombre || 'Nombre del Participante');
  const liveCountry = String(answers.delegacion || 'Sede Local').toUpperCase();
  const liveSport = String(answers.deporte || activeProfile.name);
  const liveFlight = answers.llega_en_avion ? String(answers.nro_vuelo_ida || 'Vuelo a confirmar') : null;

  const activeMode: WizardMode =
    mode === 'wizard' && isAdmin
      ? 'catalog'
      : mode === 'manage' && !isPrivileged
        ? 'catalog'
        : mode === 'my_registrations' && isAdmin
          ? 'catalog'
          : mode;

  const activeManageTab: ManageTab = !isAdmin && manageTab !== 'checkin' ? 'checkin' : manageTab;

  const normalizeText = (v: string) =>
    v
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();

  const filteredCheckinRegs = checkinSearch.trim()
    ? registrations.filter((r) =>
        normalizeText(`${r.participant_full_name} ${r.participant_doc_id || ''}`).includes(
          normalizeText(checkinSearch.trim())
        )
      )
    : registrations;

  const checkedInCount = registrations.filter((r) => Boolean(r.checked_in_at)).length;
  const confirmedCount = registrations.filter((r) => r.status === 'confirmed').length;

  return (
    <div className="theme-cna min-h-screen bg-[#F7FBFE] text-[#0F2942]">
      <div className="h-1.5 bg-gradient-to-r from-[#0F2942] via-[#0284C7] to-[#38BDF8]" />

      {/* CNA Institutional Header matching App Base Etapa 1 */}
      <header className="border-b border-[#BAE6FD] bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <button type="button" onClick={() => setMode('catalog')} className="flex items-center text-left">
            <CnaLogo size={52} />
          </button>

          <nav className="flex items-center gap-6 text-xs font-semibold uppercase tracking-widest">
            <button
              type="button"
              onClick={() => setMode('catalog')}
              className={`border-b-2 pb-1 transition ${
                activeMode === 'catalog'
                  ? 'border-[#0284C7] text-[#0F2942]'
                  : 'border-transparent text-[#0369A1] hover:border-[#0284C7] hover:text-[#0F2942]'
              }`}
            >
              {lab.eventsLabel}
            </button>

            {!isAdmin && (
              <button
                type="button"
                onClick={() => setMode('my_registrations')}
                className={`border-b-2 pb-1 transition ${
                  activeMode === 'my_registrations'
                    ? 'border-[#0284C7] text-[#0F2942]'
                    : 'border-transparent text-[#0369A1] hover:border-[#0284C7] hover:text-[#0F2942]'
                }`}
              >
                MIS INSCRIPCIONES
              </button>
            )}

            {lab.user && (
              <div className="flex items-center gap-3 border-l border-[#BAE6FD] pl-5 normal-case tracking-normal">
                <div className="text-right">
                  <div className="text-xs font-semibold text-[#0F2942]">
                    {lab.user.full_name.replace(/\s*\((Admin|Participante)\)\s*$/i, '')}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={lab.logout}
                  className="rounded p-1.5 text-[#0369A1] hover:bg-[#E0F2FE] hover:text-[#0F2942]"
                  title="Cerrar sesión"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8">
        {/* 1. AGENDA (Participante/Delegado) o EVENTOS (Admin/Staff) */}
        {activeMode === 'catalog' && !isPrivileged && (
          <div className="space-y-8">
            <div className="border-b border-[#BAE6FD] pb-4">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#0284C7]">
                Calendario Institucional
              </p>
              <h1 className="mt-1 text-4xl font-medium text-[#0F2942]">Convocatorias Abiertas</h1>
            </div>

            <div className="divide-y divide-[#BAE6FD] border-y border-[#BAE6FD]">
              {lab.events.map((ev, idx) => (
                <article key={ev.id} className="grid grid-cols-1 gap-6 py-8 md:grid-cols-12 md:items-center">
                  <div className="md:col-span-2">
                    <span className="font-['Newsreader',serif] text-4xl font-light text-[#0284C7]">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div className="mt-1 text-[11px] uppercase tracking-widest text-[#0369A1]">
                      {ev.starts_at ? new Date(ev.starts_at).toLocaleDateString('es-AR') : 'Próximamente'}
                    </div>
                  </div>
                  <div className="md:col-span-7">
                    <h2 className="text-2xl font-semibold text-[#0F2942]">{ev.title}</h2>
                    {ev.description && (
                      <p className="mt-2 text-sm leading-relaxed text-slate-600">{ev.description}</p>
                    )}
                    {ev.location && (
                      <div className="mt-2 flex items-center gap-1.5 text-xs font-medium text-[#0369A1]">
                        <MapPin className="h-3.5 w-3.5" />
                        <span>{ev.location}</span>
                      </div>
                    )}
                  </div>
                  <div className="flex md:col-span-3 md:justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        lab.selectEvent(ev.id);
                        setStepIdx(0);
                        setMode('wizard');
                      }}
                      className="inline-flex items-center gap-2 border border-[#0284C7] bg-[#0284C7] px-5 py-3 text-xs font-semibold uppercase tracking-widest text-white transition hover:border-[#0369A1] hover:bg-[#0369A1]"
                    >
                      Inscribirse <ArrowUpRight className="h-4 w-4" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}

        {activeMode === 'catalog' && isPrivileged && (
          <div className="space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#BAE6FD] pb-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#0284C7]">Administración</p>
                <h1 className="mt-1 font-['Newsreader',serif] text-4xl font-medium text-[#0F2942]">EVENTOS</h1>
              </div>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setShowCreate((v) => !v)}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#0284C7] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0369A1]"
                >
                  <Plus className="h-4 w-4" />
                  Nuevo evento
                </button>
              )}
            </div>

            {showCreate && isAdmin && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setCreating(true);
                  try {
                    const created = await lab.createEvent({
                      title: newTitle,
                      location: newLocation,
                      description: newDesc,
                    });
                    if (created) {
                      setNewTitle('');
                      setNewLocation('');
                      setNewDesc('');
                      setShowCreate(false);
                      setManageTab('builder');
                      setMode('manage');
                    }
                  } finally {
                    setCreating(false);
                  }
                }}
                className="space-y-4 rounded-xl border border-[#BAE6FD] bg-white p-5 shadow-xs"
              >
                <h2 className="text-base font-semibold text-[#0F2942]">Crear nuevo evento</h2>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">Título del evento</label>
                    <input
                      type="text"
                      required
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      placeholder="Ej. Seminario de Artes Marciales"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">Lugar / Sede</label>
                    <input
                      type="text"
                      value={newLocation}
                      onChange={(e) => setNewLocation(e.target.value)}
                      placeholder="Ej. Sede Central"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">Descripción</label>
                  <textarea
                    rows={2}
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCreate(false)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-600"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={creating}
                    className="rounded-lg bg-[#0284C7] px-4 py-1.5 text-sm font-semibold text-white hover:bg-[#0369A1]"
                  >
                    {creating ? 'Creando...' : 'Crear y editar formulario'}
                  </button>
                </div>
              </form>
            )}

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {lab.events.map((ev) => (
                <div
                  key={ev.id}
                  onClick={() => {
                    lab.selectEvent(ev.id);
                    setManageTab(isAdmin ? 'builder' : 'checkin');
                    setMode('manage');
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      lab.selectEvent(ev.id);
                      setManageTab(isAdmin ? 'builder' : 'checkin');
                      setMode('manage');
                    }
                  }}
                  className="flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-sky-400 hover:shadow-md"
                >
                  <div>
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                        {ev.status === 'published' ? 'Inscripción abierta' : ev.status}
                      </span>
                      <span className="text-xs text-slate-400">
                        {ev.profiles.length} {ev.profiles.length === 1 ? 'perfil' : 'perfiles'}
                      </span>
                    </div>
                    <h2 className="mb-2 text-lg font-bold text-[#0F2942]">{ev.title}</h2>
                    <p className="mb-4 text-sm text-slate-600">{ev.description}</p>
                    <div className="space-y-1.5 text-xs text-slate-500">
                      {ev.location && (
                        <div className="flex items-center gap-1.5">
                          <MapPin className="h-4 w-4 text-slate-400" />
                          {ev.location}
                        </div>
                      )}
                      {ev.starts_at && (
                        <div className="flex items-center gap-1.5">
                          <Calendar className="h-4 w-4 text-slate-400" />
                          {new Date(ev.starts_at).toLocaleDateString('es-AR', {
                            day: '2-digit',
                            month: 'long',
                            year: 'numeric',
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-5 border-t border-slate-100 pt-4">
                    <span className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#0F2942] px-3.5 py-2 text-sm font-semibold text-white">
                      <Settings className="h-4 w-4" />
                      {isAdmin ? 'Gestionar evento' : 'Check-in'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 2. WIZARD SPLIT ENROLLMENT FLOW (Preserved Split-Screen with CNA palette) */}
        {activeMode === 'wizard' && !isAdmin && (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => setMode('catalog')}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#0284C7]"
            >
              <ArrowLeft className="h-4 w-4" />
              Volver a la agenda
            </button>

            <div className="grid grid-cols-1 overflow-hidden rounded-2xl border border-[#BAE6FD] bg-white shadow-lg lg:grid-cols-12">
              {/* LEFT SPLIT: CNA Navy-to-Sky Stepper + Live Credential Preview */}
              <aside className="flex flex-col justify-between bg-gradient-to-br from-[#0F2942] via-[#134F73] to-[#0369A1] p-7 text-white lg:col-span-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold text-sky-100">
                      {activeProfile.name}
                    </span>
                    <span className="text-xs font-medium text-sky-200">
                      {Number(activeProfile.price_amount) > 0
                        ? `$${activeProfile.price_amount} ${activeProfile.price_currency}`
                        : 'Gratuito'}
                    </span>
                  </div>

                  <h1 className="mt-3 text-xl font-bold leading-snug text-white">{activeEvent.title}</h1>
                  {activeEvent.location && <p className="mt-1 text-xs text-sky-100/80">{activeEvent.location}</p>}

                  {/* Vertical Stepper */}
                  <ol className="mt-7 space-y-3">
                    {visibleSections.map((sec, idx) => {
                      const done = idx < clampedStep;
                      const active = idx === clampedStep;
                      return (
                        <li key={sec.key}>
                          <button
                            type="button"
                            onClick={() => setStepIdx(idx)}
                            className="flex w-full items-center gap-3 text-left"
                          >
                            <span
                              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition ${
                                done
                                  ? 'bg-[#38BDF8] text-[#0F2942]'
                                  : active
                                    ? 'border-2 border-[#38BDF8] bg-white/15 text-white'
                                    : 'border border-white/30 text-sky-200'
                              }`}
                            >
                              {done ? <Check className="h-4 w-4" /> : idx + 1}
                            </span>
                            <div>
                              <div className={`text-sm font-semibold ${active ? 'text-white' : 'text-sky-100/80'}`}>
                                {sec.title}
                              </div>
                              <div className="text-[11px] text-sky-200/70">
                                {sec.fields.filter((f) => isFieldVisible(f, answers)).length} campos activos
                              </div>
                            </div>
                          </button>
                        </li>
                      );
                    })}
                    <li>
                      <button
                        type="button"
                        onClick={() => setStepIdx(visibleSections.length)}
                        className="flex w-full items-center gap-3 text-left"
                      >
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                            clampedStep === visibleSections.length
                              ? 'border-2 border-[#38BDF8] bg-white/15 text-white'
                              : 'border border-white/30 text-sky-200'
                          }`}
                        >
                          {visibleSections.length + 1}
                        </span>
                        <span className="text-sm font-semibold text-sky-100/90">Revisión y Confirmación</span>
                      </button>
                    </li>
                  </ol>
                </div>

                {/* LIVE CREDENTIAL PREVIEW */}
                <div className="mt-8 rounded-xl border border-white/20 bg-white/10 p-4 backdrop-blur-sm">
                  <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-sky-200">
                    <span>Vista previa de Credencial</span>
                    <span>{Number(activeProfile.price_amount) > 0 ? `$${activeProfile.price_amount}` : 'GRATIS'}</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-base font-bold text-white">{liveName}</div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-sky-100">
                        <span className="rounded bg-white/20 px-1.5 py-0.5 text-[11px] font-semibold">
                          {liveCountry}
                        </span>
                        <span>•</span>
                        <span className="capitalize">{liveSport}</span>
                      </div>
                      {liveFlight && (
                        <div className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-amber-200">
                          <Plane className="h-3 w-3" /> Arribo: {liveFlight}
                        </div>
                      )}
                    </div>
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-white text-[#0F2942]">
                      <QrCode className="h-8 w-8" />
                    </div>
                  </div>
                </div>
              </aside>

              {/* RIGHT SPLIT: Single Focused Step */}
              <section className="flex flex-col justify-between p-8 lg:col-span-7">
                <div>
                  <div className="mb-6">
                    <div className="mb-2 flex items-center justify-between text-xs font-medium text-slate-500">
                      <span>
                        Paso {clampedStep + 1} de {totalSteps}
                      </span>
                      <span>{progressPct}% completado</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-[#0284C7] transition-all duration-300"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>

                  {clampedStep === 0 && activeEvent.profiles.length > 1 && (
                    <div className="mb-6 flex flex-wrap gap-2">
                      {activeEvent.profiles.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => lab.setSelectedProfileId(p.id)}
                          className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition ${
                            p.id === activeProfile.id
                              ? 'border-[#0284C7] bg-sky-50 text-[#0369A1]'
                              : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          {p.name} ({Number(p.price_amount) > 0 ? `$${p.price_amount}` : 'Gratis'})
                        </button>
                      ))}
                    </div>
                  )}

                  {currentSection ? (
                    <div>
                      <h2 className="text-2xl font-bold text-[#0F2942]">{currentSection.title}</h2>
                      <p className="mt-1 text-xs text-slate-500">
                        {currentSection.description ||
                          'Completá los datos de esta etapa; los campos condicionales se ajustan en tiempo real.'}
                      </p>

                      <div className="mt-6 space-y-5">
                        {currentSection.fields
                          .filter((f) => isFieldVisible(f, answers))
                          .map((field) => {
                            const val = answers[field.key];
                            return (
                              <div key={field.key}>
                                {field.type !== 'checkbox' && (
                                  <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                                    {field.label}
                                    {field.required && <span className="ml-1 text-rose-500">*</span>}
                                  </label>
                                )}

                                {field.type === 'select' ? (
                                  (field.options?.length || 0) <= 4 ? (
                                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                                      {(field.options || []).map((opt) => {
                                        const active = val === opt.value;
                                        return (
                                          <button
                                            key={opt.value}
                                            type="button"
                                            onClick={() => setAnswer(field.key, opt.value)}
                                            className={`rounded-lg border px-3 py-2.5 text-sm font-medium transition ${
                                              active
                                                ? 'border-[#0284C7] bg-[#0284C7] text-white shadow-xs'
                                                : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-sky-400'
                                            }`}
                                          >
                                            {opt.label}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  ) : (
                                    <ModernSelect
                                      value={String(val ?? '')}
                                      onChange={(nextVal) => setAnswer(field.key, nextVal)}
                                      options={(field.options || []).map((o) => ({
                                        value: o.value,
                                        label: o.label,
                                      }))}
                                    />
                                  )
                                ) : field.type === 'checkbox' ? (
                                  <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
                                    <input
                                      type="checkbox"
                                      checked={val === true}
                                      onChange={(e) => setAnswer(field.key, e.target.checked)}
                                      className="h-5 w-5 accent-[#0284C7]"
                                    />
                                    <span className="text-sm font-medium text-slate-800">{field.label}</span>
                                  </label>
                                ) : (
                                  <input
                                    type={
                                      field.type === 'datetime'
                                        ? 'datetime-local'
                                        : field.type === 'phone'
                                          ? 'tel'
                                          : field.type === 'file'
                                            ? 'text'
                                            : field.type
                                    }
                                    placeholder={
                                      field.type === 'file'
                                        ? 'Nombre o link de documento adjunto...'
                                        : `Ingresar ${field.label.toLowerCase()}`
                                    }
                                    value={String(val ?? '')}
                                    onChange={(e) => setAnswer(field.key, e.target.value)}
                                    className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm focus:border-[#0284C7] focus:ring-2 focus:ring-sky-500/20 focus:outline-none"
                                  />
                                )}
                              </div>
                            );
                          })}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <h2 className="text-2xl font-bold text-[#0F2942]">Revisá y confirmá la inscripción</h2>
                      <p className="text-sm text-slate-600">
                        Verificá que todos los datos del participante estén correctos antes de emitir la solicitud.
                      </p>
                      <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
                        {Object.entries(answers).map(([k, v]) => (
                          <div key={k} className="text-xs">
                            <span className="font-medium text-slate-400 uppercase">{k}: </span>
                            <span className="font-semibold text-slate-800">{String(v)}</span>
                          </div>
                        ))}
                      </div>

                      <div className="flex flex-wrap gap-3 pt-2">
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await lab.submitRegistration(false);
                            if (ok) {
                              setStepIdx(0);
                              setMode('my_registrations');
                            }
                          }}
                          className="rounded-lg bg-[#0284C7] px-6 py-3 text-sm font-bold text-white hover:bg-[#0369A1]"
                        >
                          Confirmar Inscripción
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Step navigation footer */}
                <div className="mt-8 flex items-center justify-between border-t border-slate-100 pt-5">
                  <button
                    type="button"
                    disabled={clampedStep === 0}
                    onClick={() => setStepIdx((s) => Math.max(0, s - 1))}
                    className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                  >
                    <ArrowLeft className="h-4 w-4" /> Anterior
                  </button>
                  {clampedStep < totalSteps - 1 && (
                    <button
                      type="button"
                      onClick={() => setStepIdx((s) => Math.min(totalSteps - 1, s + 1))}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2942] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0284C7]"
                    >
                      Siguiente etapa <ArrowRight className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </section>
            </div>
          </div>
        )}

        {/* 3. MIS INSCRIPCIONES (Participante / Delegado) */}
        {activeMode === 'my_registrations' && !isAdmin && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-bold text-[#0F2942]">Mis Inscripciones</h1>
                <p className="text-sm text-slate-600">
                  Inscripciones propias y de participantes a tu cargo.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMode('catalog')}
                className="rounded-lg bg-[#0284C7] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0369A1]"
              >
                Nueva inscripción
              </button>
            </div>

            {registrations.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                Todavía no tenés inscripciones registradas en este evento.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {registrations.map((reg) => (
                  <div key={reg.id} className="space-y-2 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-medium text-[#0284C7]">{reg.event_title}</p>
                        <h2 className="text-lg font-bold text-[#0F2942]">{reg.participant_full_name}</h2>
                        <p className="text-xs text-slate-500">Perfil: {reg.profile_name}</p>
                      </div>
                      <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-[#0369A1]">
                        {reg.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 4. GESTIÓN DE EVENTO (Admin / Staff — Orden: Editor -> Respuestas -> Check-in) */}
        {activeMode === 'manage' && isPrivileged && (
          <div className="space-y-3.5">
            <div>
              <button
                type="button"
                onClick={() => setMode('catalog')}
                className="mb-1 inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-[#0284C7]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Volver a eventos
              </button>
              <h1 className="text-2xl font-bold text-[#0F2942]">{activeEvent.title}</h1>
            </div>

            <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2.5">
              {isAdmin && (
                <>
                  <button
                    type="button"
                    onClick={() => setManageTab('builder')}
                    className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold ${
                      activeManageTab === 'builder'
                        ? 'bg-[#0284C7] text-white'
                        : 'bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Wrench className="h-4 w-4" />
                    Editor
                  </button>
                  <button
                    type="button"
                    onClick={() => setManageTab('registrations')}
                    className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold ${
                      activeManageTab === 'registrations'
                        ? 'bg-[#0284C7] text-white'
                        : 'bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Users className="h-4 w-4" />
                    Respuestas ({registrations.length})
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setManageTab('checkin')}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold ${
                  activeManageTab === 'checkin'
                    ? 'bg-[#0284C7] text-white'
                    : 'bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                <QrCode className="h-4 w-4" />
                Check-in
              </button>
            </div>

            {activeManageTab === 'builder' && isAdmin && (
              <FormBuilder
                key={activeProfile.id}
                initialSchema={activeProfile.form_schema_json}
                onSave={lab.updateFormSchema}
                profiles={activeEvent.profiles}
                selectedProfileId={activeProfile.id}
                onSelectProfile={lab.setSelectedProfileId}
                eventHeader={{
                  title: activeEvent.title,
                  description: activeEvent.description,
                  bannerImage: (activeEvent.config_json?.banner_image as string | null | undefined) || null,
                }}
              />
            )}

            {activeManageTab === 'registrations' && isAdmin && (
              <div className="space-y-4">
                <div className="overflow-hidden rounded-lg border border-slate-200 border-t-[6px] border-t-[#0284C7] bg-white p-6 shadow-xs">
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
                      onClick={lab.exportExcel}
                      className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-[#188038] transition hover:bg-[#E6F4EA]"
                    >
                      <FileSpreadsheet className="h-5 w-5 text-[#188038]" />
                      Exportar Excel (.xlsx)
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                          <th className="py-2 pr-4">Participante</th>
                          <th className="py-2 pr-4">Perfil</th>
                          <th className="py-2 pr-4">Cargado por</th>
                          <th className="py-2 pr-4">Estado</th>
                          <th className="py-2 text-right">Acciones</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {registrations.map((reg) => (
                          <tr key={reg.id}>
                            <td className="py-3 pr-4">
                              <div className="font-semibold text-slate-900">{reg.participant_full_name}</div>
                              <div className="text-xs text-slate-500">
                                {reg.participant_email || reg.participant_doc_id || ''}
                              </div>
                            </td>
                            <td className="py-3 pr-4 text-slate-600">{reg.profile_name}</td>
                            <td className="py-3 pr-4 text-xs text-slate-500">{reg.managed_by_name}</td>
                            <td className="py-3 pr-4">
                              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                                {reg.status}
                              </span>
                            </td>
                            <td className="py-3 text-right">
                              {reg.status !== 'confirmed' && (
                                <button
                                  type="button"
                                  onClick={() => lab.approveRegistrationOrPayment(reg)}
                                  className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  Aprobar
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {activeManageTab === 'checkin' && (
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <h3 className="text-base font-semibold text-slate-800">Lista de Asistencia en Tiempo Real</h3>
                    <span className="rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold text-[#0369A1]">
                      Acreditados: {checkedInCount} / {confirmedCount} confirmados
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative w-64">
                      <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={checkinSearch}
                        onChange={(e) => setCheckinSearch(e.target.value)}
                        placeholder="Buscar por nombre o DNI..."
                        className="w-full rounded-lg border border-slate-300 py-1.5 pr-8 pl-9 text-sm focus:border-[#0284C7] focus:outline-none"
                      />
                      {checkinSearch && (
                        <button
                          type="button"
                          onClick={() => setCheckinSearch('')}
                          className="absolute top-1/2 right-2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={qrInput}
                    onChange={(e) => setQrInput(e.target.value)}
                    placeholder="Token QR escaneado..."
                    className="w-full max-w-sm rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      void lab.checkinByToken(qrInput);
                      setQrInput('');
                    }}
                    className="rounded-lg bg-[#0284C7] px-4 py-1.5 text-sm font-semibold text-white hover:bg-[#0369A1]"
                  >
                    Validar QR
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                        <th className="py-2 pr-4">Participante</th>
                        <th className="py-2 pr-4">DNI / Doc</th>
                        <th className="py-2 pr-4">Perfil</th>
                        <th className="py-2 pr-4">Asistencia</th>
                        <th className="py-2 text-right">Acción</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredCheckinRegs.map((reg) => (
                        <tr key={reg.id}>
                          <td className="py-2.5 pr-4 font-medium text-slate-800">{reg.participant_full_name}</td>
                          <td className="py-2.5 pr-4 text-slate-600">{reg.participant_doc_id || '-'}</td>
                          <td className="py-2.5 pr-4 text-slate-600">{reg.profile_name}</td>
                          <td className="py-2.5 pr-4">
                            {reg.checked_in_at ? (
                              <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                                <CheckCircle2 className="h-4 w-4" /> Presente
                              </span>
                            ) : (
                              <span className="text-slate-400">Pendiente</span>
                            )}
                          </td>
                          <td className="py-2.5 text-right">
                            {reg.status === 'confirmed' && !reg.checked_in_at && reg.qr_token && (
                              <button
                                type="button"
                                onClick={() => lab.checkinByToken(reg.qr_token!)}
                                className="rounded-md bg-[#0F2942] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#0284C7]"
                              >
                                Acreditar
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
      <footer className="border-t border-[#BAE6FD] py-4 text-center text-[11px] uppercase tracking-widest text-[#0284C7]">
        Centro Nikkei Argentino
      </footer>
    </div>
  );
}
