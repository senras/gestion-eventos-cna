import { useEffect, useState } from 'react';
import { ArrowUpRight, CheckCircle2, Download, LogOut, Plus, QrCode, Stamp } from 'lucide-react';
import { isFieldVisible, isSectionVisible } from '../components/form-renderer/FormRenderer';
import { FormBuilder } from '../components/form-builder/FormBuilder';
import { LoginPage } from '../pages/LoginPage';
import { CnaLogo } from './CnaLayout';
import type { DesignLabController } from './useDesignLabData';

type EditorialPage = 'agenda' | 'dossier' | 'my_registrations' | 'gafetes' | 'builder' | 'login';

export function Design4EditorialNikkei({ lab }: { lab: DesignLabController }) {
  const [page, setPage] = useState<EditorialPage>('agenda');
  const [qrInput, setQrInput] = useState('');
  const [submittedName, setSubmittedName] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newLocation, setNewLocation] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [creating, setCreating] = useState(false);

  const { activeEvent, activeProfile, answers, setAnswer, registrations, isAdmin, isStaff } = lab;

  useEffect(() => {
    if (lab.user && page === 'login') {
      setPage('agenda');
    } else if (!lab.user && page === 'my_registrations') {
      setPage('agenda');
    }
  }, [lab.user, page]);

  if (!activeEvent || !activeProfile) return null;

  const allowedPages: { id: EditorialPage; label: string }[] = !lab.user || isAdmin
    ? [{ id: 'agenda', label: lab.eventsLabel }]
    : isStaff
      ? [
          { id: 'agenda', label: lab.eventsLabel },
          { id: 'my_registrations', label: 'MIS INSCRIPCIONES' },
          { id: 'gafetes', label: 'CHECK-IN' },
        ]
      : [
          { id: 'agenda', label: lab.eventsLabel },
          { id: 'my_registrations', label: 'MIS INSCRIPCIONES' },
        ];

  const activePage: EditorialPage =
    page === 'login' && !lab.user
      ? 'login'
      : allowedPages.some((p) => p.id === page) ||
          (!isAdmin && page === 'dossier') ||
          (isAdmin && (page === 'builder' || page === 'gafetes'))
        ? page
        : 'agenda';

  return (
    <div className="min-h-screen bg-[#FAF7F2] font-['Inter',sans-serif] text-[#1C1917]">
      {/* Editorial Masthead */}
      <header className="border-b border-[#E5DEC9] bg-[#FAF7F2]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-5">
          <button type="button" onClick={() => setPage('agenda')} className="flex items-center text-left">
            <CnaLogo size={52} />
          </button>

          <nav className="flex flex-wrap items-center gap-6 text-xs font-semibold uppercase tracking-widest">
            {allowedPages.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setPage(item.id)}
                className={`border-b-2 pb-1 transition ${
                  activePage === item.id
                    ? 'border-[#B91C1C] text-[#B91C1C]'
                    : 'border-transparent text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {item.label}
              </button>
            ))}

            {lab.user ? (
              <div className="flex items-center gap-3 border-l border-[#E5DEC9] pl-5 normal-case tracking-normal">
                <div className="text-right">
                  <div className="text-xs font-semibold text-[#1C1917]">
                    {lab.user.full_name.replace(/\s*\((Admin|Participante)\)\s*$/i, '')}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={lab.logout}
                  className="rounded p-1.5 text-[#57534E] hover:bg-[#EFEAE0] hover:text-[#B91C1C]"
                  title="Cerrar sesión"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setPage('login')}
                className="bg-[#B91C1C] px-4 py-2 text-xs font-semibold uppercase tracking-widest text-white transition hover:bg-[#991B1B]"
              >
                Ingresar
              </button>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-10">
        {activePage === 'login' && <LoginPage variant="editorial" onSuccess={() => setPage('agenda')} />}
        {/* AGENDA EDITORIAL */}
        {activePage === 'agenda' && (
          <div className="space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5DEC9] pb-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#78716C]">
                  {isAdmin ? 'Administración' : 'Calendario Institucional'}
                </p>
                <h1 className="mt-1 font-['Newsreader',serif] text-4xl font-medium">
                  {isAdmin ? 'EVENTOS' : 'Convocatorias Abiertas'}
                </h1>
              </div>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setShowCreate((v) => !v)}
                  className="inline-flex items-center gap-2 bg-[#B91C1C] px-5 py-2.5 text-xs font-semibold uppercase tracking-widest text-white transition hover:bg-[#991B1B]"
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
                      setPage('builder');
                    }
                  } finally {
                    setCreating(false);
                  }
                }}
                className="space-y-4 border border-[#E5DEC9] bg-white p-6"
              >
                <h2 className="font-['Newsreader',serif] text-xl font-semibold text-[#1C1917]">
                  Crear nuevo evento
                </h2>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#57534E]">
                      Título del evento
                    </label>
                    <input
                      type="text"
                      required
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      placeholder="Ej. Seminario de Artes Marciales"
                      className="w-full border border-[#D6CEBF] bg-[#FAF7F2]/60 px-3 py-2 text-sm focus:border-[#B91C1C] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#57534E]">
                      Lugar / Sede
                    </label>
                    <input
                      type="text"
                      value={newLocation}
                      onChange={(e) => setNewLocation(e.target.value)}
                      placeholder="Ej. Sede Central"
                      className="w-full border border-[#D6CEBF] bg-[#FAF7F2]/60 px-3 py-2 text-sm focus:border-[#B91C1C] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#57534E]">
                    Descripción
                  </label>
                  <textarea
                    rows={2}
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    className="w-full border border-[#D6CEBF] bg-[#FAF7F2]/60 px-3 py-2 text-sm focus:border-[#B91C1C] focus:bg-white focus:outline-none"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCreate(false)}
                    className="border border-[#D6CEBF] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#57534E]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={creating}
                    className="bg-[#1C1917] px-5 py-2 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#B91C1C]"
                  >
                    {creating ? 'Creando...' : 'Crear y editar formulario'}
                  </button>
                </div>
              </form>
            )}

            <div className="divide-y divide-[#E5DEC9] border-y border-[#E5DEC9]">
              {lab.events.map((ev, idx) => (
                <article
                  key={ev.id}
                  onClick={
                    isAdmin
                      ? () => {
                          lab.selectEvent(ev.id);
                          setPage('builder');
                        }
                      : undefined
                  }
                  className={`grid grid-cols-1 gap-6 py-8 md:grid-cols-12 md:items-center ${
                    isAdmin ? 'cursor-pointer transition hover:bg-white/60' : ''
                  }`}
                >
                  <div className="md:col-span-2">
                    <span className="font-['Newsreader',serif] text-4xl font-light text-[#B91C1C]">
                      0{idx + 1}
                    </span>
                    <div className="mt-1 text-[11px] uppercase tracking-widest text-[#78716C]">
                      {ev.starts_at ? new Date(ev.starts_at).toLocaleDateString('es-AR') : 'Próximamente'}
                    </div>
                  </div>
                  <div className="md:col-span-7">
                    <h2 className="font-['Newsreader',serif] text-2xl font-semibold text-[#1C1917]">{ev.title}</h2>
                    <p className="mt-2 text-sm leading-relaxed text-[#57534E]">{ev.description}</p>
                    <p className="mt-2 text-xs font-medium text-[#78716C]">{ev.location}</p>
                  </div>
                  <div className="flex md:col-span-3 md:justify-end">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        lab.selectEvent(ev.id);
                        setPage(isAdmin ? 'builder' : 'dossier');
                      }}
                      className="inline-flex items-center gap-2 border border-[#1C1917] bg-[#1C1917] px-5 py-3 text-xs font-semibold uppercase tracking-widest text-[#FAF7F2] transition hover:bg-[#B91C1C] hover:border-[#B91C1C]"
                    >
                      {isAdmin ? 'Gestionar evento' : 'Inscribirse'} <ArrowUpRight className="h-4 w-4" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}

        {/* DOSSIER FORM (NUMBERED EDITORIAL SECTIONS + PILL BUTTONS) */}
        {activePage === 'dossier' && !isAdmin && (
          <div className="space-y-10">
            {submittedName && (
              <div className="border-l-4 border-emerald-700 bg-white p-5 text-sm text-[#1C1917] shadow-xs">
                Inscripción registrada correctamente para <strong>{submittedName}</strong>.
              </div>
            )}
            {/* Hero Banner */}
            <div className="border border-[#E5DEC9] bg-white p-8">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5DEC9] pb-6">
                <div className="max-w-2xl">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#B91C1C]">
                    Formulario Oficial de Inscripción
                  </div>
                  <h1 className="mt-2 font-['Newsreader',serif] text-3xl font-medium text-[#1C1917] sm:text-4xl">
                    {activeEvent.title}
                  </h1>
                  <p className="mt-2 text-sm text-[#57534E]">{activeEvent.description}</p>
                </div>
                <select
                  value={activeEvent.id}
                  onChange={(e) => lab.selectEvent(e.target.value)}
                  className="border border-[#D6CEBF] bg-[#FAF7F2] px-3 py-2 text-xs font-medium"
                >
                  {lab.events.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      Evento: {ev.title}
                    </option>
                  ))}
                </select>
              </div>

              {/* Profile Stamp Selector */}
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#78716C]">Categoría:</span>
                {activeEvent.profiles.map((p) => {
                  const active = p.id === activeProfile.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => lab.setSelectedProfileId(p.id)}
                      className={`border px-4 py-2 text-xs font-semibold uppercase tracking-wider transition ${
                        active
                          ? 'border-[#B91C1C] bg-[#B91C1C] text-white'
                          : 'border-[#D6CEBF] bg-[#FAF7F2] text-[#44403C] hover:border-[#1C1917]'
                      }`}
                    >
                      {p.name} — {Number(p.price_amount) > 0 ? `$${p.price_amount} ${p.price_currency}` : 'Sin cargo'}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Editorial Two-Column Sections (01, 02, 03...) */}
            <div className="space-y-8">
              {activeProfile.form_schema_json.sections.map((sec, sIdx) => {
                if (!isSectionVisible(sec, answers)) return null;
                const visible = sec.fields.filter((f) => isFieldVisible(f, answers));
                if (visible.length === 0) return null;

                return (
                  <section
                    key={sec.key}
                    className="grid grid-cols-1 gap-6 border-t-2 border-[#1C1917] pt-6 md:grid-cols-12"
                  >
                    <div className="md:col-span-4">
                      <div className="font-['Newsreader',serif] text-3xl font-light text-[#B91C1C]">
                        0{sIdx + 1}
                      </div>
                      <h2 className="mt-1 font-['Newsreader',serif] text-xl font-semibold text-[#1C1917]">
                        {sec.title}
                      </h2>
                      <p className="mt-1 text-xs text-[#78716C]">
                        Los campos condicionales se despliegan automáticamente según la disciplina o traslado seleccionado.
                      </p>
                    </div>

                    <div className="border border-[#E5DEC9] bg-white p-6 md:col-span-8">
                      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                        {visible.map((field) => {
                          const val = answers[field.key];
                          const wide = field.type === 'select' || field.type === 'checkbox' || field.type === 'file';
                          return (
                            <div key={field.key} className={wide ? 'sm:col-span-2' : ''}>
                              {field.type !== 'checkbox' && (
                                <label className="mb-2 block text-[11px] font-bold uppercase tracking-wider text-[#57534E]">
                                  {field.label}
                                  {field.required && <span className="ml-1 text-[#B91C1C]">*</span>}
                                </label>
                              )}

                              {field.type === 'select' ? (
                                <div className="flex flex-wrap gap-2">
                                  {(field.options || []).map((opt) => {
                                    const active = val === opt.value;
                                    return (
                                      <button
                                        key={opt.value}
                                        type="button"
                                        onClick={() => setAnswer(field.key, opt.value)}
                                        className={`border px-4 py-2 text-xs font-semibold transition ${
                                          active
                                            ? 'border-[#1C1917] bg-[#1C1917] text-white'
                                            : 'border-[#D6CEBF] bg-[#FAF7F2] text-[#1C1917] hover:border-[#B91C1C]'
                                        }`}
                                      >
                                        {opt.label}
                                      </button>
                                    );
                                  })}
                                </div>
                              ) : field.type === 'checkbox' ? (
                                <label className="flex cursor-pointer items-center gap-3 border border-[#E5DEC9] bg-[#FAF7F2] p-3.5 text-sm font-medium">
                                  <input
                                    type="checkbox"
                                    checked={val === true}
                                    onChange={(e) => setAnswer(field.key, e.target.checked)}
                                    className="h-4 w-4 accent-[#B91C1C]"
                                  />
                                  <span>{field.label}</span>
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
                                  placeholder={field.type === 'file' ? 'Referencia de documento...' : ''}
                                  value={String(val ?? '')}
                                  onChange={(e) => setAnswer(field.key, e.target.value)}
                                  className="w-full border border-[#D6CEBF] bg-[#FAF7F2]/60 px-3.5 py-2.5 text-sm focus:border-[#B91C1C] focus:bg-white focus:outline-none"
                                />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </section>
                );
              })}
            </div>

            <div className="flex flex-wrap justify-end gap-4 border-t border-[#E5DEC9] pt-6">
              <button
                type="button"
                onClick={() => lab.submitRegistration(true)}
                className="border border-[#1C1917] bg-transparent px-6 py-3 text-xs font-semibold uppercase tracking-widest text-[#1C1917] hover:bg-[#EFEAE0]"
              >
                Registrar y sumar otro integrante
              </button>
              <button
                type="button"
                onClick={async () => {
                  const ok = await lab.submitRegistration(false);
                  if (ok) setSubmittedName(ok.participant_full_name);
                }}
                className="bg-[#B91C1C] px-8 py-3 text-xs font-semibold uppercase tracking-widest text-white hover:bg-[#991B1B]"
              >
                Presentar Inscripción Oficial
              </button>
            </div>
          </div>
        )}

        {/* ADMIN EVENT MANAGEMENT SUB-BAR (only inside event management, not in top nav) */}
        {isAdmin && (activePage === 'builder' || activePage === 'gafetes') && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-[#E5DEC9] pb-4">
            <div>
              <button
                type="button"
                onClick={() => setPage('agenda')}
                className="text-xs font-semibold uppercase tracking-widest text-[#78716C] hover:text-[#B91C1C]"
              >
                ← Volver a Eventos
              </button>
              <h2 className="mt-1 font-['Newsreader',serif] text-2xl font-semibold text-[#1C1917]">
                {activeEvent.title}
              </h2>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPage('builder')}
                className={`border px-4 py-2 text-xs font-semibold uppercase tracking-widest transition ${
                  activePage === 'builder'
                    ? 'border-[#B91C1C] bg-[#B91C1C] text-white'
                    : 'border-[#D6CEBF] bg-white text-[#44403C] hover:border-[#1C1917]'
                }`}
              >
                Editor
              </button>
              <button
                type="button"
                onClick={() => setPage('gafetes')}
                className={`border px-4 py-2 text-xs font-semibold uppercase tracking-widest transition ${
                  activePage === 'gafetes'
                    ? 'border-[#B91C1C] bg-[#B91C1C] text-white'
                    : 'border-[#D6CEBF] bg-white text-[#44403C] hover:border-[#1C1917]'
                }`}
              >
                Respuestas & Check-in ({registrations.length})
              </button>
            </div>
          </div>
        )}

        {/* OFFICIAL TOURNAMENT BADGES (GAFETES) + CHECK-IN + EXCEL */}
        {activePage === 'gafetes' && (isAdmin || isStaff) && (
          <div className="space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-4 border border-[#E5DEC9] bg-white p-5">
              <div className="flex flex-1 items-center gap-2">
                <QrCode className="h-5 w-5 text-[#B91C1C]" />
                <input
                  type="text"
                  value={qrInput}
                  onChange={(e) => setQrInput(e.target.value)}
                  placeholder="Validar código QR de gafete en recepción..."
                  className="w-full max-w-sm border border-[#D6CEBF] px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    void lab.checkinByToken(qrInput);
                    setQrInput('');
                  }}
                  className="bg-[#1C1917] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white"
                >
                  Sellar Asistencia
                </button>
              </div>

              {isAdmin && (
                <button
                  type="button"
                  onClick={lab.exportExcel}
                  className="inline-flex items-center gap-2 border border-[#1C1917] px-4 py-2 text-xs font-semibold uppercase tracking-wider hover:bg-[#1C1917] hover:text-white"
                >
                  <Download className="h-4 w-4" /> Padrón Excel (.xlsx)
                </button>
              )}
            </div>

            {/* Printable Gafete Cards Grid */}
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {registrations.map((reg) => (
                <div
                  key={reg.id}
                  className="relative flex flex-col justify-between overflow-hidden border border-[#D6CEBF] bg-white shadow-xs"
                >
                  <div className="bg-[#B91C1C] px-5 py-3 text-white flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-[0.2em]">{reg.profile_name}</span>
                    <span className="font-serif text-xs">日系 2027</span>
                  </div>

                  <div className="p-6 space-y-4">
                    <div>
                      <div className="font-['Newsreader',serif] text-2xl font-semibold text-[#1C1917]">
                        {reg.participant_full_name}
                      </div>
                      <div className="mt-1 text-xs uppercase tracking-wider text-[#78716C]">
                        {String(reg.answers_json.delegacion || 'General')} •{' '}
                        {String(reg.answers_json.deporte || reg.participant_doc_id || 'Participante')}
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-y border-[#F0EBE0] py-3">
                      <div>
                        <div className="text-[10px] uppercase text-[#78716C]">Estado</div>
                        <div className="text-xs font-bold text-[#1C1917]">
                          {reg.status === 'confirmed' ? 'HABILITADO' : 'PENDIENTE PAGO'}
                        </div>
                        {reg.qr_token && (
                          <code className="mt-1 block font-mono text-[10px] text-[#78716C]">{reg.qr_token}</code>
                        )}
                      </div>
                      <div className="flex h-14 w-14 items-center justify-center border border-[#E5DEC9] bg-[#FAF7F2]">
                        <QrCode className="h-9 w-9 text-[#1C1917]" />
                      </div>
                    </div>

                    {reg.checked_in_at ? (
                      <div className="flex items-center justify-center gap-1.5 border-2 border-emerald-700 bg-emerald-50 py-1.5 text-xs font-bold uppercase tracking-widest text-emerald-800">
                        <CheckCircle2 className="h-4 w-4" /> Acreditado en Sede
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        {isAdmin && reg.status !== 'confirmed' && (
                          <button
                            type="button"
                            onClick={() => lab.approveRegistrationOrPayment(reg)}
                            className="flex-1 bg-amber-700 py-2 text-[11px] font-semibold uppercase tracking-wider text-white"
                          >
                            Aprobar Comprobante
                          </button>
                        )}
                        {reg.qr_token && (
                          <button
                            type="button"
                            onClick={() => lab.checkinByToken(reg.qr_token!)}
                            className="inline-flex flex-1 items-center justify-center gap-1 bg-[#1C1917] py-2 text-[11px] font-semibold uppercase tracking-wider text-white hover:bg-[#B91C1C]"
                          >
                            <Stamp className="h-3.5 w-3.5" /> Acreditar QR
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activePage === 'my_registrations' && Boolean(lab.user) && !isAdmin && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5DEC9] pb-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#78716C]">Participación</p>
                <h1 className="mt-1 font-['Newsreader',serif] text-4xl font-medium">Mis Inscripciones</h1>
              </div>
              <button
                type="button"
                onClick={() => setPage('agenda')}
                className="bg-[#1C1917] px-5 py-2.5 text-xs font-semibold uppercase tracking-widest text-white hover:bg-[#B91C1C]"
              >
                Nueva inscripción
              </button>
            </div>

            {registrations.length === 0 ? (
              <div className="border border-[#E5DEC9] bg-white p-10 text-center text-sm text-[#57534E]">
                Todavía no tenés inscripciones registradas.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {registrations.map((reg) => (
                  <div key={reg.id} className="space-y-2 border border-[#E5DEC9] bg-white p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#B91C1C]">
                          {reg.event_title}
                        </p>
                        <h2 className="font-['Newsreader',serif] text-xl font-semibold text-[#1C1917]">
                          {reg.participant_full_name}
                        </h2>
                        <p className="text-xs text-[#78716C]">Perfil: {reg.profile_name}</p>
                      </div>
                      <span className="border border-[#E5DEC9] bg-[#FAF7F2] px-2.5 py-0.5 text-xs font-semibold text-[#1C1917]">
                        {reg.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activePage === 'builder' && isAdmin && (
          <FormBuilder initialSchema={activeProfile.form_schema_json} onSave={lab.updateFormSchema} />
        )}
      </main>
      <footer className="border-t border-[#E5DEC9] py-4 text-center text-[11px] uppercase tracking-widest text-[#78716C]">
        Centro Nikkei Argentino
      </footer>
    </div>
  );
}
