import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiFetchBlob, apiRequest } from '../api/client';
import type {
  CheckinResponse,
  EventItem,
  EventProfile,
  FieldType,
  FormField,
  FormSchema,
  RegistrationItem,
} from '../api/types';
import { isFieldVisible, isSectionVisible } from '../components/form-renderer/FormRenderer';
import { useAuth } from '../context/AuthContext';

export type DesignId = 'classic' | 'editorial' | 'fusion';
export type DesignView = 'catalog' | 'enroll' | 'builder' | 'admin';

const FALLBACK_EVENTS: EventItem[] = [
  {
    id: 'demo-torneo-2027',
    title: 'Torneo Deportivo Internacional Nikkei 2027',
    slug: 'torneo-internacional-2027',
    description:
      'Encuentro deportivo con delegaciones de Argentina, Brasil y Perú. Incluye registro de disciplina, apto médico y coordinación de vuelos.',
    location: 'Polideportivo Asociación Japonesa, Buenos Aires',
    starts_at: '2027-02-15T09:00:00Z',
    ends_at: '2027-02-18T18:00:00Z',
    status: 'published',
    config_json: { max_capacity: 500, requires_manual_approval: true, checkin_enabled: true },
    created_at: '2026-12-14T00:00:00Z',
    payment_methods: [
      {
        id: 'pm-transfer',
        event_id: 'demo-torneo-2027',
        provider: 'manual_transfer',
        display_name: 'Transferencia Bancaria (0% comisión)',
        is_active: true,
        config_json: {
          alias: 'ASOC.JAPONESA.EVENTOS',
          cbu: '0110099920000012345678',
          titular: 'Asociación Civil Nikkei',
          instructions: 'Transferir el total y adjuntar comprobante.',
        },
      },
    ],
    profiles: [
      {
        id: 'prof-atleta',
        event_id: 'demo-torneo-2027',
        name: 'Atleta',
        description: 'Participante deportivo de delegación oficial.',
        max_capacity: 350,
        price_amount: '25000.00',
        price_currency: 'ARS',
        sort_order: 0,
        form_schema_json: {
          version: 1,
          sections: [
            {
              key: 'datos_personales',
              title: 'Datos Personales',
              fields: [
                { key: 'nombre_completo', type: 'text', label: 'Nombre y apellido completo', required: true },
                { key: 'email', type: 'email', label: 'Email de contacto', required: true },
                { key: 'dni_pasaporte', type: 'text', label: 'DNI / Pasaporte', required: true },
              ],
            },
            {
              key: 'delegacion_deporte',
              title: 'Delegación y Disciplina',
              fields: [
                {
                  key: 'delegacion',
                  type: 'select',
                  label: 'Delegación / País',
                  required: true,
                  is_scope_field: true,
                  options: [
                    { value: 'argentina', label: 'Argentina' },
                    { value: 'brasil', label: 'Brasil' },
                    { value: 'peru', label: 'Perú' },
                  ],
                },
                {
                  key: 'deporte',
                  type: 'select',
                  label: 'Deporte',
                  required: true,
                  is_scope_field: true,
                  options: [
                    { value: 'futbol', label: 'Fútbol' },
                    { value: 'voley', label: 'Vóley' },
                    { value: 'tenis_mesa', label: 'Tenis de Mesa' },
                  ],
                },
                {
                  key: 'posicion_futbol',
                  type: 'select',
                  label: 'Posición en cancha',
                  required: true,
                  visible_if: {
                    mode: 'all',
                    rules: [{ field: 'deporte', op: 'eq', value: 'futbol' }],
                  },
                  options: [
                    { value: 'arquero', label: 'Arquero' },
                    { value: 'defensor', label: 'Defensor' },
                    { value: 'mediocampista', label: 'Mediocampista' },
                    { value: 'delantero', label: 'Delantero' },
                  ],
                },
              ],
            },
            {
              key: 'viaje',
              title: 'Traslados y Vuelos',
              fields: [
                {
                  key: 'llega_en_avion',
                  type: 'checkbox',
                  label: '¿Llega en avión y requiere traslado desde aeropuerto?',
                  required: false,
                },
                {
                  key: 'aerolinea_ida',
                  type: 'text',
                  label: 'Aerolínea (Ida)',
                  required: true,
                  visible_if: { mode: 'all', rules: [{ field: 'llega_en_avion', op: 'is_true' }] },
                },
                {
                  key: 'nro_vuelo_ida',
                  type: 'text',
                  label: 'Número de vuelo (Ida)',
                  required: true,
                  visible_if: { mode: 'all', rules: [{ field: 'llega_en_avion', op: 'is_true' }] },
                },
                {
                  key: 'fecha_hora_arribo',
                  type: 'datetime',
                  label: 'Fecha y hora estimada de arribo',
                  required: true,
                  visible_if: { mode: 'all', rules: [{ field: 'llega_en_avion', op: 'is_true' }] },
                },
              ],
            },
          ],
        },
      },
      {
        id: 'prof-acompanante',
        event_id: 'demo-torneo-2027',
        name: 'Acompañante / Público',
        description: 'Familiar o acompañante sin participación deportiva.',
        price_amount: '10000.00',
        price_currency: 'ARS',
        sort_order: 1,
        form_schema_json: {
          version: 1,
          sections: [
            {
              key: 'general',
              title: 'Datos de acompañamiento',
              fields: [
                { key: 'nombre_completo', type: 'text', label: 'Nombre y apellido completo', required: true },
                {
                  key: 'delegacion',
                  type: 'select',
                  label: 'Delegación a la que acompaña',
                  required: true,
                  options: [
                    { value: 'argentina', label: 'Argentina' },
                    { value: 'brasil', label: 'Brasil' },
                    { value: 'peru', label: 'Perú' },
                  ],
                },
              ],
            },
          ],
        },
      },
    ],
  },
  {
    id: 'demo-charla-2027',
    title: 'Seminario de Cultura y Liderazgo Juvenil',
    slug: 'seminario-cultura-2027',
    description:
      'Charla abierta sobre intercambio cultural y proyectos comunitarios. Formulario simple de datos básicos y acreditación QR.',
    location: 'Sede Central — Salón Auditorio',
    starts_at: '2027-01-20T18:00:00Z',
    ends_at: '2027-01-20T21:00:00Z',
    status: 'published',
    config_json: { max_capacity: 120, requires_manual_approval: false, checkin_enabled: true },
    created_at: '2026-12-14T00:00:00Z',
    payment_methods: [],
    profiles: [
      {
        id: 'prof-charla',
        event_id: 'demo-charla-2027',
        name: 'Asistente General',
        description: 'Entrada libre con acreditación QR.',
        max_capacity: 120,
        price_amount: '0.00',
        price_currency: 'ARS',
        sort_order: 0,
        form_schema_json: {
          version: 1,
          sections: [
            {
              key: 'datos_personales',
              title: 'Datos Personales',
              fields: [
                { key: 'nombre_completo', type: 'text', label: 'Nombre y apellido completo', required: true },
                { key: 'email', type: 'email', label: 'Email', required: true },
                { key: 'telefono', type: 'phone', label: 'Teléfono de contacto', required: true },
              ],
            },
            {
              key: 'participacion',
              title: 'Modalidad',
              fields: [
                {
                  key: 'modalidad',
                  type: 'select',
                  label: 'Modalidad de asistencia',
                  required: true,
                  options: [
                    { value: 'presencial', label: 'Presencial' },
                    { value: 'virtual', label: 'Virtual' },
                  ],
                },
                {
                  key: 'restriccion_alimentaria',
                  type: 'text',
                  label: '¿Restricción alimentaria para el coffee break?',
                  required: false,
                  visible_if: { mode: 'all', rules: [{ field: 'modalidad', op: 'eq', value: 'presencial' }] },
                },
              ],
            },
          ],
        },
      },
    ],
  },
];

const FALLBACK_REGISTRATIONS: RegistrationItem[] = [
  {
    id: 'reg-1',
    event_id: 'demo-torneo-2027',
    profile_id: 'prof-atleta',
    managed_by_user_id: 'u-delegado',
    participant_full_name: 'Mateo Tanaka',
    participant_email: 'mateo.tanaka@example.com',
    participant_doc_id: '40123456',
    status: 'confirmed',
    answers_json: {
      nombre_completo: 'Mateo Tanaka',
      email: 'mateo.tanaka@example.com',
      dni_pasaporte: '40123456',
      delegacion: 'argentina',
      deporte: 'futbol',
      posicion_futbol: 'mediocampista',
      llega_en_avion: false,
    },
    scope_values_json: { delegacion: 'argentina', deporte: 'futbol' },
    qr_token: 'NIKKEI-QR-MATEO-2027',
    checked_in_at: null,
    created_at: '2026-12-14T12:00:00Z',
    updated_at: '2026-12-14T12:00:00Z',
    profile_name: 'Atleta',
    event_title: 'Torneo Deportivo Internacional Nikkei 2027',
    managed_by_name: 'Martín Sato (Delegado)',
    payments: [
      {
        id: 'pay-1',
        registration_id: 'reg-1',
        payment_method_id: 'pm-transfer',
        provider: 'manual_transfer',
        amount: '25000.00',
        currency: 'ARS',
        status: 'approved',
        external_reference: 'TRF-10442',
        created_at: '2026-12-14T12:10:00Z',
      },
    ],
  },
  {
    id: 'reg-2',
    event_id: 'demo-torneo-2027',
    profile_id: 'prof-atleta',
    managed_by_user_id: 'u-delegado',
    participant_full_name: 'Lucas Yamamoto',
    participant_email: 'lucas.yamamoto@example.com',
    participant_doc_id: 'PE-889120',
    status: 'pending_approval',
    answers_json: {
      nombre_completo: 'Lucas Yamamoto',
      email: 'lucas.yamamoto@example.com',
      dni_pasaporte: 'PE-889120',
      delegacion: 'peru',
      deporte: 'voley',
      llega_en_avion: true,
      aerolinea_ida: 'LATAM',
      nro_vuelo_ida: 'LA2468',
      fecha_hora_arribo: '2027-02-14T16:40',
    },
    scope_values_json: { delegacion: 'peru', deporte: 'voley' },
    qr_token: null,
    checked_in_at: null,
    created_at: '2026-12-14T14:20:00Z',
    updated_at: '2026-12-14T14:20:00Z',
    profile_name: 'Atleta',
    event_title: 'Torneo Deportivo Internacional Nikkei 2027',
    managed_by_name: 'Martín Sato (Delegado)',
    payments: [
      {
        id: 'pay-2',
        registration_id: 'reg-2',
        payment_method_id: 'pm-transfer',
        provider: 'manual_transfer',
        amount: '25000.00',
        currency: 'ARS',
        status: 'submitted_receipt',
        external_reference: 'TRF-99881',
        created_at: '2026-12-14T14:25:00Z',
      },
    ],
  },
  {
    id: 'reg-3',
    event_id: 'demo-torneo-2027',
    profile_id: 'prof-atleta',
    managed_by_user_id: 'u-participante',
    participant_full_name: 'Camila Kobayashi',
    participant_email: 'camila.k@example.com',
    participant_doc_id: 'BR-552190',
    status: 'confirmed',
    answers_json: {
      nombre_completo: 'Camila Kobayashi',
      email: 'camila.k@example.com',
      dni_pasaporte: 'BR-552190',
      delegacion: 'brasil',
      deporte: 'tenis_mesa',
      llega_en_avion: true,
      aerolinea_ida: 'GOL',
      nro_vuelo_ida: 'G3-7650',
      fecha_hora_arribo: '2027-02-14T11:15',
    },
    scope_values_json: { delegacion: 'brasil', deporte: 'tenis_mesa' },
    qr_token: 'NIKKEI-QR-CAMILA-2027',
    checked_in_at: '2026-12-14T15:05:00Z',
    created_at: '2026-12-14T13:00:00Z',
    updated_at: '2026-12-14T15:05:00Z',
    profile_name: 'Atleta',
    event_title: 'Torneo Deportivo Internacional Nikkei 2027',
    managed_by_name: 'Camila Kobayashi',
    payments: [],
  },
];

export function useDesignLabData() {
  const { user, login, logout } = useAuth();
  const [events, setEvents] = useState<EventItem[]>(FALLBACK_EVENTS);
  const [selectedEventId, setSelectedEventId] = useState<string>(FALLBACK_EVENTS[0].id);
  const [selectedProfileId, setSelectedProfileId] = useState<string>(FALLBACK_EVENTS[0].profiles[0].id);
  const [view, setView] = useState<DesignView>('enroll');
  const [answers, setAnswers] = useState<Record<string, unknown>>({
    delegacion: 'argentina',
    deporte: 'futbol',
    llega_en_avion: true,
  });
  const [registrations, setRegistrations] = useState<RegistrationItem[]>([]);
  const [backendLive, setBackendLive] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const isAdmin = user?.global_role === 'admin';

  const notify = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 4000);
  }, []);

  const refreshEvents = useCallback(async () => {
    try {
      const list = await apiRequest<EventItem[]>('/events');
      if (list.length > 0) {
        setEvents(list);
        setBackendLive(true);
        setSelectedEventId((prev) => (list.some((e) => e.id === prev) ? prev : list[0].id));
      }
    } catch {
      setBackendLive(false);
    }
  }, []);

  const refreshRegistrations = useCallback(
    async (evId: string) => {
      const userIsStaff = !isAdmin && Boolean(user?.staff_event_ids?.includes(evId));

      if (!backendLive) {
        if (isAdmin || userIsStaff) {
          setRegistrations(FALLBACK_REGISTRATIONS.filter((r) => r.event_id === evId));
        } else if (user) {
          setRegistrations(
            FALLBACK_REGISTRATIONS.filter((r) => r.event_id === evId && r.managed_by_user_id === user.id)
          );
        } else {
          setRegistrations([]);
        }
        return;
      }

      if (!user) {
        setRegistrations([]);
        return;
      }

      try {
        if (isAdmin || userIsStaff) {
          const regs = await apiRequest<RegistrationItem[]>(`/events/${evId}/registrations`);
          setRegistrations(regs);
        } else {
          const myRegs = await apiRequest<RegistrationItem[]>('/my/registrations');
          setRegistrations(myRegs.filter((r) => r.event_id === evId));
        }
      } catch {
        setRegistrations([]);
      }
    },
    [backendLive, isAdmin, user]
  );

  useEffect(() => {
    void refreshEvents();
  }, [refreshEvents]);

  const activeEvent = useMemo(
    () => events.find((e) => e.id === selectedEventId) || events[0],
    [events, selectedEventId]
  );

  const isStaff = useMemo(
    () => Boolean(!isAdmin && activeEvent && user?.staff_event_ids?.includes(activeEvent.id)),
    [activeEvent, isAdmin, user]
  );

  useEffect(() => {
    if (activeEvent && !activeEvent.profiles.some((p) => p.id === selectedProfileId)) {
      if (activeEvent.profiles[0]) {
        setSelectedProfileId(activeEvent.profiles[0].id);
      }
    }
  }, [activeEvent, selectedProfileId]);

  useEffect(() => {
    if (activeEvent) {
      void refreshRegistrations(activeEvent.id);
    }
  }, [activeEvent, refreshRegistrations]);

  const activeProfile: EventProfile | undefined = useMemo(
    () => activeEvent?.profiles.find((p) => p.id === selectedProfileId) || activeEvent?.profiles[0],
    [activeEvent, selectedProfileId]
  );

  const selectEvent = (eventId: string, nextView?: DesignView) => {
    setSelectedEventId(eventId);
    const ev = events.find((e) => e.id === eventId);
    if (ev?.profiles[0]) {
      setSelectedProfileId(ev.profiles[0].id);
    }
    setAnswers({});
    if (nextView) setView(nextView);
  };

  const setAnswer = (key: string, value: unknown) => {
    setAnswers((prev) => ({ ...prev, [key]: value }));
  };

  const submitRegistration = async (keepDelegateContext = false) => {
    if (!activeEvent || !activeProfile) return null;

    // Validate visible required fields locally first for immediate feedback
    for (const sec of activeProfile.form_schema_json.sections) {
      if (!isSectionVisible(sec, answers)) continue;
      for (const f of sec.fields) {
        if (!isFieldVisible(f, answers)) continue;
        const val = answers[f.key];
        const empty =
          val === undefined ||
          val === null ||
          (typeof val === 'string' && val.trim() === '') ||
          (f.type === 'checkbox' && f.required && val !== true);
        if (f.required && empty) {
          notify(`Falta completar: "${f.label}"`);
          return null;
        }
      }
    }

    if (backendLive && user && user.global_role !== 'admin') {
      try {
        const created = await apiRequest<RegistrationItem>(`/events/${activeEvent.id}/registrations`, {
          method: 'POST',
          body: JSON.stringify({
            profile_id: activeProfile.id,
            answers_json: answers,
          }),
        });
        setRegistrations((prev) => [created, ...prev]);
        notify(`Inscripción guardada en SQLite para ${created.participant_full_name}`);
        if (keepDelegateContext) {
          setAnswers((prev) => ({
            delegacion: prev.delegacion,
            deporte: prev.deporte,
          }));
        } else {
          setAnswers({});
        }
        return created;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Error al inscribir');
        return null;
      }
    }

    // Local preview fallback (or when viewing as Admin/Guest)
    const name = String(answers.nombre_completo || answers.nombre || user?.full_name || 'Nuevo Participante');
    const isPaid = Number(activeProfile.price_amount) > 0;
    const mockReg: RegistrationItem = {
      id: `local-${Date.now()}`,
      event_id: activeEvent.id,
      profile_id: activeProfile.id,
      managed_by_user_id: user?.id || 'demo-user',
      participant_full_name: name,
      participant_email: String(answers.email || ''),
      participant_doc_id: String(answers.dni_pasaporte || ''),
      status: isPaid ? 'pending_approval' : 'confirmed',
      answers_json: { ...answers },
      scope_values_json: {
        ...(answers.delegacion ? { delegacion: answers.delegacion } : {}),
        ...(answers.deporte ? { deporte: answers.deporte } : {}),
      },
      qr_token: isPaid ? null : `QR-${Date.now().toString().slice(-6)}`,
      checked_in_at: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      profile_name: activeProfile.name,
      event_title: activeEvent.title,
      managed_by_name: user?.full_name || 'Demo Local',
      payments: isPaid
        ? [
            {
              id: `pay-${Date.now()}`,
              registration_id: `local-${Date.now()}`,
              payment_method_id: 'pm-transfer',
              provider: 'manual_transfer',
              amount: activeProfile.price_amount,
              currency: activeProfile.price_currency,
              status: 'submitted_receipt',
              external_reference: 'DEMO-TRF',
              created_at: new Date().toISOString(),
            },
          ]
        : [],
    };
    setRegistrations((prev) => [mockReg, ...prev]);
    notify(`Inscripción registrada (simulación interactiva): ${name}`);
    if (keepDelegateContext) {
      setAnswers((prev) => ({ delegacion: prev.delegacion, deporte: prev.deporte }));
    } else {
      setAnswers({});
    }
    return mockReg;
  };

  const approveRegistrationOrPayment = async (reg: RegistrationItem) => {
    const latestPay = reg.payments[reg.payments.length - 1];
    if (backendLive && user?.global_role === 'admin') {
      try {
        if (latestPay && latestPay.status === 'submitted_receipt') {
          await apiRequest(`/payments/${latestPay.id}/review`, {
            method: 'POST',
            body: JSON.stringify({ action: 'approve' }),
          });
        } else {
          await apiRequest(`/events/${reg.event_id}/registrations/${reg.id}/review`, {
            method: 'POST',
            body: JSON.stringify({ action: 'approve' }),
          });
        }
        await refreshRegistrations(reg.event_id);
        notify(`Aprobado y QR emitido para ${reg.participant_full_name}`);
        return;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Error al aprobar');
        return;
      }
    }

    setRegistrations((prev) =>
      prev.map((r) =>
        r.id === reg.id
          ? {
              ...r,
              status: 'confirmed',
              qr_token: r.qr_token || `NIKKEI-QR-${r.id.slice(-5).toUpperCase()}`,
              payments: r.payments.map((p) => ({ ...p, status: 'approved' })),
            }
          : r
      )
    );
    notify(`Comprobante verificado y QR generado para ${reg.participant_full_name}`);
  };

  const checkinByToken = async (qrToken: string) => {
    const clean = qrToken.trim();
    if (!clean || !activeEvent) return;

    if (backendLive && (user?.global_role === 'admin' || isStaff)) {
      try {
        const res = await apiRequest<CheckinResponse>(`/events/${activeEvent.id}/checkin`, {
          method: 'POST',
          body: JSON.stringify({ qr_token: clean }),
        });
        await refreshRegistrations(activeEvent.id);
        notify(res.message);
        return;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'QR inválido');
        return;
      }
    }

    const target = registrations.find((r) => r.qr_token === clean);
    if (!target) {
      notify('Código QR no encontrado en este evento.');
      return;
    }
    if (target.checked_in_at) {
      notify(`Atención: ${target.participant_full_name} ya estaba acreditado.`);
      return;
    }
    setRegistrations((prev) =>
      prev.map((r) => (r.id === target.id ? { ...r, checked_in_at: new Date().toISOString() } : r))
    );
    notify(`Asistencia confirmada: ${target.participant_full_name}`);
  };

  const exportExcel = async () => {
    if (!activeEvent) return;
    if (backendLive && user?.global_role === 'admin') {
      try {
        const blob = await apiFetchBlob(`/events/${activeEvent.id}/export/xlsx`);
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `inscripciones-${activeEvent.slug}.xlsx`;
        a.click();
        URL.revokeObjectURL(url);
        notify('Planilla Excel (.xlsx) descargada.');
        return;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Iniciá sesión como Admin para descargar el Excel real');
        return;
      }
    }
    notify('Para descargar el archivo .xlsx real desde el servidor, seleccioná el rol "Admin" arriba.');
  };

  const updateFormSchema = async (nextSchema: FormSchema) => {
    if (!activeEvent || !activeProfile) return;
    setEvents((prev) =>
      prev.map((ev) =>
        ev.id === activeEvent.id
          ? {
              ...ev,
              profiles: ev.profiles.map((p) =>
                p.id === activeProfile.id ? { ...p, form_schema_json: nextSchema } : p
              ),
            }
          : ev
      )
    );

    if (backendLive && user?.global_role === 'admin') {
      try {
        await apiRequest(`/events/${activeEvent.id}/profiles/${activeProfile.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ form_schema_json: nextSchema }),
        });
        notify('Formulario actualizado en SQLite.');
        return;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Error guardando esquema');
        return;
      }
    }
    notify('Formulario actualizado en vista previa interactiva.');
  };

  const quickAddFieldToProfile = async (
    sectionIdx: number,
    label: string,
    type: FieldType,
    required: boolean,
    optionsCsv?: string,
    condField?: string,
    condValue?: string
  ) => {
    if (!activeProfile) return;
    const slug =
      label
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '') || `campo_${Date.now().toString().slice(-4)}`;

    const newField: FormField = {
      key: `${slug}_${Date.now().toString().slice(-3)}`,
      label,
      type,
      required,
    };
    if ((type === 'select' || type === 'multiselect') && optionsCsv) {
      newField.options = optionsCsv
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((opt) => ({
          label: opt,
          value: opt
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-z0-9]+/g, '_'),
        }));
    }
    if (condField) {
      const target = activeProfile.form_schema_json.sections
        .flatMap((s) => s.fields)
        .find((f) => f.key === condField);
      newField.visible_if = {
        mode: 'all',
        rules: [
          {
            field: condField,
            op: target?.type === 'checkbox' ? 'is_true' : 'eq',
            value: target?.type === 'checkbox' ? true : condValue || '',
          },
        ],
      };
    }

    const sections = [...activeProfile.form_schema_json.sections];
    if (sections.length === 0) {
      sections.push({ key: 'general', title: 'Datos Generales', fields: [newField] });
    } else {
      const idx = Math.min(sectionIdx, sections.length - 1);
      sections[idx] = { ...sections[idx], fields: [...sections[idx].fields, newField] };
    }
    await updateFormSchema({ ...activeProfile.form_schema_json, sections });
  };

  const switchDemoRole = async (email: string) => {
    try {
      await login(email, 'demo1234');
      notify(`Sesión JWT activa: ${email}`);
    } catch {
      notify('Backend no detectado en :8000 — levantá FastAPI para cambiar sesión JWT real.');
    }
  };

  const createEvent = async (input: { title: string; location: string; description: string }) => {
    const cleanTitle = input.title.trim();
    if (!cleanTitle) return null;
    const slug = `${cleanTitle
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')}-${Date.now().toString().slice(-4)}`;

    const defaultSchema: FormSchema = {
      version: 1,
      sections: [
        {
          key: 'seccion_1',
          title: 'Datos generales',
          fields: [{ key: 'pregunta_1', type: 'text', label: 'Pregunta sin título', required: false }],
        },
      ],
    };

    if (backendLive && isAdmin) {
      try {
        const created = await apiRequest<EventItem>('/events', {
          method: 'POST',
          body: JSON.stringify({
            title: cleanTitle,
            slug,
            location: input.location.trim(),
            description: input.description.trim(),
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
                form_schema_json: defaultSchema,
              },
            ],
          }),
        });
        setEvents((prev) => [created, ...prev]);
        setSelectedEventId(created.id);
        if (created.profiles[0]) setSelectedProfileId(created.profiles[0].id);
        notify(`Evento "${created.title}" creado.`);
        return created;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Error al crear evento');
        return null;
      }
    }

    const mockId = `local-ev-${Date.now()}`;
    const profId = `local-prof-${Date.now()}`;
    const mockEvent: EventItem = {
      id: mockId,
      title: cleanTitle,
      slug,
      description: input.description.trim(),
      location: input.location.trim(),
      starts_at: null,
      ends_at: null,
      status: 'published',
      config_json: { requires_manual_approval: false, notifications_enabled: true, checkin_enabled: true },
      created_at: new Date().toISOString(),
      payment_methods: [],
      profiles: [
        {
          id: profId,
          event_id: mockId,
          name: 'Asistente General',
          price_amount: '0.00',
          price_currency: 'ARS',
          form_schema_json: defaultSchema,
          sort_order: 0,
        },
      ],
    };
    setEvents((prev) => [mockEvent, ...prev]);
    setSelectedEventId(mockEvent.id);
    setSelectedProfileId(profId);
    notify(`Evento "${mockEvent.title}" creado.`);
    return mockEvent;
  };

  const eventsLabel =
    isAdmin || isStaff || (user?.staff_event_ids?.length ?? 0) > 0 ? 'EVENTOS' : 'AGENDA';

  const handleLogout = () => {
    logout();
    setAnswers({});
    notify('Sesión cerrada.');
  };

  return {
    user,
    logout: handleLogout,
    isAdmin,
    isStaff,
    eventsLabel,
    createEvent,
    backendLive,
    events,
    activeEvent,
    activeProfile,
    selectedProfileId,
    setSelectedProfileId,
    selectEvent,
    view,
    setView,
    answers,
    setAnswers,
    setAnswer,
    registrations,
    submitRegistration,
    approveRegistrationOrPayment,
    checkinByToken,
    exportExcel,
    updateFormSchema,
    quickAddFieldToProfile,
    switchDemoRole,
    toast,
  };
}

export type DesignLabController = ReturnType<typeof useDesignLabData>;
