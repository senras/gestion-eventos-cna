import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowUpRight, Calendar, MapPin, Plus, Settings, Ticket } from 'lucide-react';
import { apiRequest } from '../api/client';
import type { EventItem } from '../api/types';
import { useAuth } from '../context/AuthContext';

export function EventsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);

  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [creating, setCreating] = useState(false);

  const loadEvents = () => {
    setLoading(true);
    apiRequest<EventItem[]>('/events')
      .then(setEvents)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadEvents();
  }, [user?.id]);

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const created = await apiRequest<EventItem>('/events', {
        method: 'POST',
        body: JSON.stringify({
          title,
          slug: slug || `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')}-${Date.now().toString().slice(-4)}`,
          location,
          description,
          status: 'published',
          config_json: {
            requires_manual_approval: false,
            notifications_enabled: true,
            checkin_enabled: true,
          },
          profiles: [
            {
              name: 'Asistente General',
              price_amount: 0,
              price_currency: 'ARS',
              form_schema_json: {
                version: 1,
                sections: [
                  {
                    key: 'seccion_1',
                    title: 'Datos generales',
                    fields: [
                      { key: 'pregunta_1', type: 'text', label: 'Pregunta sin título', required: false },
                    ],
                  },
                ],
              },
            },
          ],
        }),
      });
      setTitle('');
      setSlug('');
      setLocation('');
      setDescription('');
      setShowCreate(false);
      navigate(`/events/${created.id}/manage`);
    } finally {
      setCreating(false);
    }
  };

  const isAdmin = user?.global_role === 'admin';
  const isStaffForEvent = (evId: string) =>
    !isAdmin && Boolean(user?.staff_event_ids?.includes(evId));

  const isPrivileged = isAdmin || (user?.staff_event_ids?.length ?? 0) > 0;

  // Agenda editorial (participantes y delegados): calendario institucional con convocatorias abiertas
  if (!isPrivileged) {
    return (
      <div className="space-y-8">
        <div className="border-b border-[#BAE6FD] pb-4">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#0284C7]">Calendario Institucional</p>
          <h1 className="mt-1 text-4xl font-medium text-[#0F2942]">Convocatorias Abiertas</h1>
        </div>

        {loading ? (
          <div className="py-12 text-center text-sm text-slate-500">Cargando agenda...</div>
        ) : events.length === 0 ? (
          <div className="rounded-lg border border-[#BAE6FD] bg-white p-10 text-center text-sm text-slate-500">
            No hay convocatorias abiertas por el momento.
          </div>
        ) : (
          <div className="divide-y divide-[#BAE6FD] border-y border-[#BAE6FD]">
            {events.map((ev, idx) => (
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
                  <Link
                    to={`/events/${ev.id}/enroll`}
                    className="inline-flex items-center gap-2 border border-[#0284C7] bg-[#0284C7] px-5 py-3 text-xs font-semibold uppercase tracking-widest text-white transition hover:border-[#0369A1] hover:bg-[#0369A1]"
                  >
                    Inscribirse <ArrowUpRight className="h-4 w-4" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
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
        <form onSubmit={handleCreateEvent} className="rounded-xl border border-indigo-200 bg-white p-5 shadow-xs space-y-4">
          <h2 className="text-base font-semibold text-slate-800">Crear nuevo evento</h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Título del evento</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ej. Seminario de Artes Marciales"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Lugar / Sede</label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Ej. Sede Central"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Descripción</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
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
              className="rounded-lg bg-indigo-600 px-4 py-1.5 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              {creating ? 'Creando...' : 'Crear y editar formulario'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">Cargando eventos...</div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {events.map((ev) => {
            const isStaff = isStaffForEvent(ev.id);
            return (
              <div
                key={ev.id}
                onClick={isAdmin ? () => navigate(`/events/${ev.id}/manage`) : undefined}
                role={isAdmin ? 'button' : undefined}
                tabIndex={isAdmin ? 0 : undefined}
                onKeyDown={
                  isAdmin
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          navigate(`/events/${ev.id}/manage`);
                        }
                      }
                    : undefined
                }
                className={`flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs ${
                  isAdmin ? 'cursor-pointer transition hover:border-indigo-400 hover:shadow-md' : ''
                }`}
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

                  <h2 className="mb-2 text-lg font-bold text-slate-900">{ev.title}</h2>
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

                <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                  {!isAdmin && (
                    <Link
                      to={`/events/${ev.id}/enroll`}
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                    >
                      <Ticket className="h-4 w-4" />
                      Inscribirse
                    </Link>
                  )}

                  {(isAdmin || isStaff) && (
                    <Link
                      to={`/events/${ev.id}/manage`}
                      onClick={(e) => e.stopPropagation()}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold ${
                        isAdmin
                          ? 'flex-1 bg-slate-900 text-white hover:bg-slate-800'
                          : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <Settings className="h-4 w-4" />
                      {isAdmin ? 'Gestionar evento' : 'Check-in'}
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
