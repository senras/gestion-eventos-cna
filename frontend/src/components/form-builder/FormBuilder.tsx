import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Eye,
  GitBranch,
  GripHorizontal,
  GripVertical,
  Image as ImageIcon,
  MoreVertical,
  Plus,
  PlusCircle,
  Rows3,
  Save,
  Shield,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  FieldType,
  FormField,
  FormSchema,
  FormSection,
  VisibleIf,
  VisibleIfRule,
} from '../../api/types';
import { FormRenderer } from '../form-renderer/FormRenderer';
import { ModernSelect } from '../ui/ModernSelect';

const FIELD_TYPES: { value: FieldType; label: string }[] = [
  { value: 'text', label: 'Respuesta corta' },
  { value: 'textarea', label: 'Párrafo' },
  { value: 'select', label: 'Varias opciones' },
  { value: 'multiselect', label: 'Casillas múltiples' },
  { value: 'checkbox', label: 'Casilla Sí / No' },
  { value: 'number', label: 'Número' },
  { value: 'email', label: 'Correo electrónico' },
  { value: 'phone', label: 'Teléfono' },
  { value: 'date', label: 'Fecha' },
  { value: 'datetime', label: 'Fecha y hora' },
  { value: 'file', label: 'Subir archivo' },
];

function slugifyKey(text: string): string {
  return (
    text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || `campo_${Date.now()}`
  );
}

function makeDefaultRule(targetField: FormField): VisibleIfRule {
  if (targetField.type === 'checkbox') {
    return { field: targetField.key, op: 'is_true', value: true };
  }
  if ((targetField.type === 'select' || targetField.type === 'multiselect') && targetField.options?.length) {
    return { field: targetField.key, op: 'eq', value: targetField.options[0].value };
  }
  return { field: targetField.key, op: 'eq', value: '' };
}

function formatVisibleIfSummary(visibleIf: VisibleIf | null | undefined, allFields: FormField[]): string | null {
  if (!visibleIf || !visibleIf.rules?.length) return null;
  const joiner = visibleIf.mode === 'any' ? ' O ' : ' Y ';
  const parts = visibleIf.rules.map((r) => {
    const f = allFields.find((item) => item.key === r.field);
    const label = f?.label || r.field;
    if (r.op === 'is_true') return `${label} = Sí`;
    if (r.op === 'is_false') return `${label} = No`;
    if (r.op === 'not_empty') return `${label} respondida`;
    const optLabel = f?.options?.find((o) => o.value === r.value)?.label ?? String(r.value ?? '');
    const sign = r.op === 'neq' ? '≠' : '=';
    return `${label} ${sign} ${optLabel || '...'}`;
  });
  return parts.join(joiner);
}

interface ConditionEditorProps {
  title: string;
  visibleIf: VisibleIf | null | undefined;
  candidateFields: FormField[];
  onChange: (next: VisibleIf | null) => void;
  onClose: () => void;
}

function MinimalConditionEditor({
  title,
  visibleIf,
  candidateFields,
  onChange,
  onClose,
}: ConditionEditorProps) {
  if (candidateFields.length === 0) {
    return (
      <div className="mt-3 flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-800">
        <span>Agregá primero alguna pregunta anterior para poder usarla como condición.</span>
        <button type="button" onClick={onClose} className="font-semibold underline">
          Cerrar
        </button>
      </div>
    );
  }

  const rules = visibleIf?.rules?.length ? visibleIf.rules : [makeDefaultRule(candidateFields[0])];
  const mode = visibleIf?.mode || 'all';

  const commit = (nextRules: VisibleIfRule[], nextMode: 'all' | 'any' = mode) => {
    if (nextRules.length === 0) {
      onChange(null);
      onClose();
    } else {
      onChange({ mode: nextMode, rules: nextRules });
    }
  };

  // Ensure initial rule is persisted if opened empty
  useEffect(() => {
    if (!visibleIf?.rules?.length) {
      onChange({ mode: 'all', rules: [makeDefaultRule(candidateFields[0])] });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateRule = (idx: number, patch: Partial<VisibleIfRule>) => {
    const next = [...rules];
    next[idx] = { ...next[idx], ...patch };
    commit(next);
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="mt-3 rounded-xl border border-indigo-200/80 bg-indigo-50/40 p-3.5 text-xs"
    >
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-medium text-indigo-950">
          <GitBranch className="h-3.5 w-3.5 text-indigo-600" />
          <span>{title}</span>
        </div>

        <div className="flex items-center gap-2">
          {rules.length > 1 && (
            <select
              value={mode}
              onChange={(e) => commit(rules, e.target.value as 'all' | 'any')}
              className="rounded-md border border-indigo-200 bg-white px-2 py-1 text-[11px] font-medium text-indigo-900 focus:border-indigo-500 focus:outline-none"
            >
              <option value="all">Cumplir todas (Y)</option>
              <option value="any">Cumplir cualquiera (O)</option>
            </select>
          )}
          <button
            type="button"
            onClick={() => {
              onChange(null);
              onClose();
            }}
            className="rounded-md px-2 py-1 text-[11px] font-medium text-slate-500 hover:bg-white hover:text-red-600"
          >
            Quitar
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700"
          >
            <Check className="h-3 w-3" />
            Listo
          </button>
        </div>
      </div>

      <div className="space-y-2">
        {rules.map((rule, rIdx) => {
          const targetField = candidateFields.find((f) => f.key === rule.field) || candidateFields[0];
          const isCheckbox = targetField?.type === 'checkbox';
          const hasOptions =
            (targetField?.type === 'select' || targetField?.type === 'multiselect') &&
            Boolean(targetField?.options?.length);

          return (
            <div key={rIdx} className="flex flex-wrap items-center gap-2">
              {rIdx > 0 && (
                <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
                  {mode === 'any' ? 'O' : 'Y'}
                </span>
              )}

              {/* Question Selector */}
              <ModernSelect
                size="sm"
                value={targetField?.key || ''}
                onChange={(val) => {
                  const chosen = candidateFields.find((f) => f.key === val);
                  if (chosen) {
                    const next = [...rules];
                    next[rIdx] = makeDefaultRule(chosen);
                    commit(next);
                  }
                }}
                options={candidateFields.map((cf) => ({ value: cf.key, label: cf.label }))}
                className="min-w-[180px] max-w-[230px]"
              />

              {/* Smart Operator + Value */}
              {isCheckbox ? (
                <ModernSelect
                  size="sm"
                  value={rule.op === 'is_false' ? 'is_false' : 'is_true'}
                  onChange={(val) =>
                    updateRule(rIdx, {
                      op: val as 'is_true' | 'is_false',
                      value: val === 'is_true',
                    })
                  }
                  options={[
                    { value: 'is_true', label: 'es Sí (marcado)' },
                    { value: 'is_false', label: 'es No (sin marcar)' },
                  ]}
                  className="min-w-[150px]"
                />
              ) : (
                <>
                  <ModernSelect
                    size="sm"
                    value={rule.op === 'neq' || rule.op === 'not_empty' ? rule.op : 'eq'}
                    onChange={(val) =>
                      updateRule(rIdx, { op: val as 'eq' | 'neq' | 'not_empty' })
                    }
                    options={[
                      { value: 'eq', label: 'es igual a' },
                      { value: 'neq', label: 'es distinto de' },
                      ...(!hasOptions ? [{ value: 'not_empty', label: 'fue respondida' }] : []),
                    ]}
                    className="min-w-[130px]"
                  />

                  {rule.op !== 'not_empty' &&
                    (hasOptions ? (
                      <ModernSelect
                        size="sm"
                        value={String(rule.value ?? '')}
                        onChange={(val) => updateRule(rIdx, { value: val })}
                        options={(targetField.options || []).map((opt) => ({
                          value: opt.value,
                          label: opt.label,
                        }))}
                        className="min-w-[140px]"
                      />
                    ) : (
                      <input
                        type="text"
                        value={String(rule.value ?? '')}
                        placeholder="Valor esperado..."
                        onChange={(e) => updateRule(rIdx, { value: e.target.value })}
                        className="w-36 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
                      />
                    ))}
                </>
              )}

              {rules.length > 1 && (
                <button
                  type="button"
                  onClick={() => commit(rules.filter((_, i) => i !== rIdx))}
                  className="rounded p-1 text-slate-400 hover:bg-white hover:text-red-600"
                  title="Quitar esta condición"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => commit([...rules, makeDefaultRule(candidateFields[0])])}
        className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 hover:text-indigo-900"
      >
        <Plus className="h-3 w-3" />
        Agregar otra respuesta como condición
      </button>
    </div>
  );
}

interface EventHeaderData {
  title: string;
  description?: string | null;
  bannerImage?: string | null;
}

interface FormBuilderProps {
  initialSchema: FormSchema;
  onSave: (schema: FormSchema) => Promise<void>;
  eventHeader?: EventHeaderData;
  onSaveHeader?: (header: { title: string; description: string; bannerImage: string | null }) => Promise<void>;
  profiles?: { id: string; name: string }[];
  selectedProfileId?: string;
  onSelectProfile?: (profileId: string) => void;
}

function resizeBannerImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => reject(new Error('Formato de imagen inválido.'));
      img.onload = () => {
        const maxWidth = 1200;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function FormBuilder({
  initialSchema,
  onSave,
  eventHeader,
  onSaveHeader,
  profiles,
  selectedProfileId,
  onSelectProfile,
}: FormBuilderProps) {
  const [schema, setSchema] = useState<FormSchema>(() =>
    initialSchema?.sections?.length
      ? initialSchema
      : {
          version: 1,
          sections: [{ key: `seccion_${Date.now()}`, title: 'Sección principal', fields: [] }],
        }
  );
  const [headerTitle, setHeaderTitle] = useState(eventHeader?.title || '');
  const [headerDesc, setHeaderDesc] = useState(eventHeader?.description || '');
  const [bannerImage, setBannerImage] = useState<string | null>(eventHeader?.bannerImage || null);
  const [headerFocused, setHeaderFocused] = useState(false);
  const bannerInputRef = useRef<HTMLInputElement | null>(null);
  const [previewMode, setPreviewMode] = useState(false);
  const [previewAnswers, setPreviewAnswers] = useState<Record<string, unknown>>({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  // Google Forms active selection state
  const [activeTarget, setActiveTarget] = useState<{ sectionIdx: number; fieldIdx: number | null }>({
    sectionIdx: 0,
    fieldIdx: 0,
  });

  // Minimalist 3-dots menus & collapsed condition editors
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [editingConditionId, setEditingConditionId] = useState<string | null>(null);

  // Drag & Drop state (sections + questions + reorder modal)
  const [armedDragId, setArmedDragId] = useState<string | null>(null);
  const [draggingSectionIdx, setDraggingSectionIdx] = useState<number | null>(null);
  const [dropSectionTargetIdx, setDropSectionTargetIdx] = useState<number | null>(null);
  const [draggingField, setDraggingField] = useState<{ sIdx: number; fIdx: number } | null>(null);
  const [dropFieldTarget, setDropFieldTarget] = useState<{ sIdx: number; fIdx: number } | null>(null);
  const [reorderModalOpen, setReorderModalOpen] = useState(false);
  const [modalDragIdx, setModalDragIdx] = useState<number | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);

  // Close open 3-dot dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = () => setOpenMenuId(null);
    if (openMenuId) {
      window.addEventListener('click', handleClickOutside);
      return () => window.removeEventListener('click', handleClickOutside);
    }
  }, [openMenuId]);

  const allFields = schema.sections.flatMap((s) => s.fields);

  const updateSections = (sections: FormSection[]) => {
    setSchema((prev) => ({ ...prev, version: prev.version || 1, sections }));
  };

  // --- Section operations ---
  const addSection = (afterIdx?: number) => {
    const insertAt = afterIdx !== undefined ? afterIdx + 1 : schema.sections.length;
    const newSec: FormSection = {
      key: `seccion_${Date.now()}`,
      title: `Sección ${schema.sections.length + 1}`,
      description: '',
      fields: [
        {
          key: `campo_${Date.now().toString().slice(-4)}`,
          type: 'text',
          label: 'Pregunta sin título',
          required: false,
        },
      ],
    };
    const next = [...schema.sections];
    next.splice(insertAt, 0, newSec);
    updateSections(next);
    setActiveTarget({ sectionIdx: insertAt, fieldIdx: 0 });
  };

  const duplicateSection = (sIdx: number) => {
    const src = schema.sections[sIdx];
    const stamp = Date.now().toString().slice(-4);
    const copy: FormSection = {
      ...src,
      key: `${src.key}_copia_${stamp}`,
      title: `${src.title} (copia)`,
      fields: src.fields.map((f, idx) => ({
        ...f,
        key: `${f.key}_c${idx}_${stamp}`,
      })),
    };
    const next = [...schema.sections];
    next.splice(sIdx + 1, 0, copy);
    updateSections(next);
    setActiveTarget({ sectionIdx: sIdx + 1, fieldIdx: null });
  };

  const mergeSectionUp = (sIdx: number) => {
    if (sIdx <= 0) return;
    const next = [...schema.sections];
    const prev = next[sIdx - 1];
    const curr = next[sIdx];
    next[sIdx - 1] = {
      ...prev,
      fields: [...prev.fields, ...curr.fields],
    };
    next.splice(sIdx, 1);
    updateSections(next);
    setActiveTarget({ sectionIdx: sIdx - 1, fieldIdx: null });
  };

  const removeSection = (sIdx: number) => {
    if (schema.sections.length <= 1) return;
    const next = schema.sections.filter((_, i) => i !== sIdx);
    updateSections(next);
    setActiveTarget({ sectionIdx: Math.max(0, sIdx - 1), fieldIdx: null });
  };

  const updateSection = (sIdx: number, patch: Partial<FormSection>) => {
    const next = [...schema.sections];
    next[sIdx] = { ...next[sIdx], ...patch };
    updateSections(next);
  };

  const moveSection = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || toIdx < 0 || toIdx >= schema.sections.length) return;
    const next = [...schema.sections];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    updateSections(next);
    setActiveTarget({ sectionIdx: toIdx, fieldIdx: null });
  };

  // --- Field operations ---
  const addField = (sIdx: number, afterFieldIdx?: number) => {
    const targetSecIdx = Math.min(Math.max(0, sIdx), schema.sections.length - 1);
    const next = [...schema.sections];
    const fields = [...next[targetSecIdx].fields];
    const newField: FormField = {
      key: `campo_${Date.now().toString().slice(-4)}`,
      type: 'text',
      label: 'Pregunta',
      required: false,
    };
    const insertAt = afterFieldIdx !== undefined && afterFieldIdx !== null ? afterFieldIdx + 1 : fields.length;
    fields.splice(insertAt, 0, newField);
    next[targetSecIdx] = { ...next[targetSecIdx], fields };
    updateSections(next);
    setActiveTarget({ sectionIdx: targetSecIdx, fieldIdx: insertAt });
  };

  const duplicateField = (sIdx: number, fIdx: number) => {
    const next = [...schema.sections];
    const fields = [...next[sIdx].fields];
    const src = fields[fIdx];
    const copy: FormField = {
      ...src,
      key: `${src.key}_copia_${Date.now().toString().slice(-3)}`,
      label: `${src.label} (copia)`,
      options: src.options ? src.options.map((o) => ({ ...o })) : undefined,
    };
    fields.splice(fIdx + 1, 0, copy);
    next[sIdx] = { ...next[sIdx], fields };
    updateSections(next);
    setActiveTarget({ sectionIdx: sIdx, fieldIdx: fIdx + 1 });
  };

  const updateField = (sIdx: number, fIdx: number, patch: Partial<FormField>) => {
    const next = [...schema.sections];
    const fields = [...next[sIdx].fields];
    fields[fIdx] = { ...fields[fIdx], ...patch };
    next[sIdx] = { ...next[sIdx], fields };
    updateSections(next);
  };

  const removeField = (sIdx: number, fIdx: number) => {
    const next = [...schema.sections];
    next[sIdx] = {
      ...next[sIdx],
      fields: next[sIdx].fields.filter((_, i) => i !== fIdx),
    };
    updateSections(next);
    setActiveTarget({ sectionIdx: sIdx, fieldIdx: fIdx > 0 ? fIdx - 1 : null });
  };

  const moveField = (fromS: number, fromF: number, toS: number, toF: number) => {
    if (fromS === toS && fromF === toF) return;
    const next = schema.sections.map((s) => ({ ...s, fields: [...s.fields] }));
    const [moved] = next[fromS].fields.splice(fromF, 1);
    const adjustedIdx = fromS === toS && fromF < toF ? toF - 1 : toF;
    next[toS].fields.splice(Math.max(0, adjustedIdx), 0, moved);
    updateSections(next);
    setActiveTarget({ sectionIdx: toS, fieldIdx: Math.max(0, adjustedIdx) });
  };

  const handleBannerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeBannerImage(file);
      setBannerImage(dataUrl);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'No se pudo cargar el banner.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);
    try {
      await onSave(schema);
      if (onSaveHeader) {
        await onSaveHeader({
          title: headerTitle.trim() || 'Evento sin título',
          description: headerDesc,
          bannerImage,
        });
      }
      setMessage('Formulario guardado correctamente.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Error al guardar');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div ref={containerRef} className="space-y-3">
      <input
        ref={bannerInputRef}
        type="file"
        accept="image/*"
        onChange={handleBannerUpload}
        className="hidden"
      />

      {/* Minimalist 1-line inline controls aligned to outer edges of FormBuilder */}
      <div className="flex w-full flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {profiles && profiles.length > 0 && onSelectProfile && (
            <div className="inline-flex items-center gap-2 text-xs text-slate-600">
              <span>Perfil:</span>
              <ModernSelect
                size="sm"
                value={selectedProfileId || profiles[0].id}
                onChange={onSelectProfile}
                options={profiles.map((p) => ({ value: p.id, label: p.name }))}
                className="min-w-[160px]"
              />
            </div>
          )}
          {message && (
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
              {message}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {schema.sections.length > 1 && !previewMode && (
            <button
              type="button"
              onClick={() => setReorderModalOpen(true)}
              className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-200/70 hover:text-slate-900"
              title="Reordenar secciones"
            >
              <Rows3 className="h-3.5 w-3.5" />
              Mover secciones
            </button>
          )}
          <button
            type="button"
            onClick={() => setPreviewMode((v) => !v)}
            className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-200/70 hover:text-slate-900"
          >
            <Eye className="h-3.5 w-3.5" />
            {previewMode ? 'Volver al editor' : 'Vista previa'}
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Guardando...' : 'Guardar cambios'}
          </button>
        </div>
      </div>

      {previewMode ? (
        <div className="mx-auto max-w-[740px] space-y-4 rounded-2xl border border-indigo-200 bg-indigo-50/40 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-indigo-700">
              Vista previa en vivo — Probá aquí las preguntas y secciones condicionales
            </span>
            <button
              type="button"
              onClick={() => setPreviewAnswers({})}
              className="text-xs font-medium text-indigo-600 hover:underline"
            >
              Reiniciar respuestas
            </button>
          </div>

          {/* Event Header in Preview */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
            {bannerImage ? (
              <img src={bannerImage} alt="Banner del evento" className="h-44 w-full object-cover" />
            ) : (
              <div className="h-2.5 bg-indigo-600" />
            )}
            <div className="p-6">
              <h2 className="text-2xl font-bold text-slate-900">{headerTitle || 'Título del evento'}</h2>
              {headerDesc && <p className="mt-2 whitespace-pre-line text-sm text-slate-600">{headerDesc}</p>}
            </div>
          </div>

          <FormRenderer schema={schema} answers={previewAnswers} onChange={setPreviewAnswers} />
        </div>
      ) : (
        /* Google Forms Centered Canvas + Floating Right Action Toolbar */
        <div className="rounded-2xl border border-slate-200/80 bg-[#F3F1FA] px-3 py-6 sm:px-6">
          <div className="mx-auto flex max-w-[820px] items-start justify-center gap-4">
            {/* Main 720px Stacked Cards Column */}
            <div className="w-full max-w-[720px] space-y-6">
              {/* Fixed Form Header Component (always present at top, Google Forms style) */}
              <div
                onClick={() => {
                  setHeaderFocused(true);
                  setOpenMenuId(null);
                }}
                className={`overflow-hidden rounded-xl border bg-white shadow-xs transition ${
                  headerFocused
                    ? 'border-slate-300 border-l-[6px] border-l-[#4285F4] shadow-md'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                {bannerImage ? (
                  <div className="group relative">
                    <img src={bannerImage} alt="Banner del evento" className="h-40 w-full object-cover sm:h-48" />
                    <div className="absolute top-3 right-3 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          bannerInputRef.current?.click();
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-white/95 px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-md backdrop-blur-xs hover:bg-white"
                      >
                        <ImageIcon className="h-3.5 w-3.5 text-indigo-600" />
                        Cambiar banner
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setBannerImage(null);
                        }}
                        className="rounded-lg bg-white/95 p-1.5 text-slate-600 shadow-md backdrop-blur-xs hover:bg-white hover:text-red-600"
                        title="Quitar imagen de banner"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="h-2.5 bg-indigo-600" />
                )}

                <div className="p-6">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600">
                      Encabezado del formulario
                    </span>
                    {!bannerImage && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          bannerInputRef.current?.click();
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                      >
                        <ImageIcon className="h-3.5 w-3.5" />
                        Agregar imagen de banner
                      </button>
                    )}
                  </div>

                  <input
                    type="text"
                    value={headerTitle}
                    onChange={(e) => setHeaderTitle(e.target.value)}
                    placeholder="Título del evento"
                    className="mt-2 w-full border-0 border-b border-transparent bg-transparent pb-1 text-2xl font-bold text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none"
                  />

                  <textarea
                    rows={2}
                    value={headerDesc}
                    onChange={(e) => setHeaderDesc(e.target.value)}
                    placeholder="Descripción del evento o instrucciones para los participantes..."
                    className="mt-2 w-full resize-none border-0 border-b border-transparent bg-transparent text-sm text-slate-600 placeholder:text-slate-400 focus:border-slate-300 focus:outline-none"
                  />
                </div>
              </div>

              {schema.sections.map((section, sIdx) => {
                const isSectionFocused =
                  activeTarget.sectionIdx === sIdx && activeTarget.fieldIdx === null;
                const isDraggingThisSection = draggingSectionIdx === sIdx;
                const sectionMenuKey = `sec-menu-${section.key}`;
                const sectionCondKey = `sec-cond-${section.key}`;

                // Candidate questions for section condition: questions from OTHER sections (preferring earlier ones)
                const earlierFields = schema.sections
                  .slice(0, sIdx)
                  .flatMap((s) => s.fields);
                const otherSectionFields =
                  earlierFields.length > 0
                    ? earlierFields
                    : schema.sections.filter((_, idx) => idx !== sIdx).flatMap((s) => s.fields);

                const sectionCondSummary = formatVisibleIfSummary(section.visible_if, allFields);
                const isEditingSecCond = editingConditionId === sectionCondKey;
                const secDragArmKey = `arm-sec-${sIdx}`;

                return (
                  <div
                    key={section.key}
                    draggable={armedDragId === secDragArmKey}
                    onDragStart={(e) => {
                      if (armedDragId !== secDragArmKey) return;
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', `section:${sIdx}`);
                      setDraggingSectionIdx(sIdx);
                    }}
                    onDragEnd={() => {
                      setDraggingSectionIdx(null);
                      setDropSectionTargetIdx(null);
                      setArmedDragId(null);
                    }}
                    onDragOver={(e) => {
                      if (draggingSectionIdx !== null && draggingSectionIdx !== sIdx) {
                        e.preventDefault();
                        setDropSectionTargetIdx(sIdx);
                      }
                    }}
                    onDrop={(e) => {
                      if (draggingSectionIdx !== null) {
                        e.preventDefault();
                        moveSection(draggingSectionIdx, sIdx);
                        setDraggingSectionIdx(null);
                        setDropSectionTargetIdx(null);
                        setArmedDragId(null);
                      }
                    }}
                    className={`space-y-3 transition-opacity ${
                      isDraggingThisSection ? 'opacity-45' : 'opacity-100'
                    }`}
                  >
                    {/* Visual Drop Indicator when dragging sections */}
                    {draggingSectionIdx !== null &&
                      dropSectionTargetIdx === sIdx &&
                      draggingSectionIdx !== sIdx && (
                        <div className="flex items-center justify-center rounded-lg border-2 border-dashed border-indigo-500 bg-indigo-100/70 py-2 text-xs font-semibold text-indigo-700">
                          Soltar sección en la posición {sIdx + 1}
                        </div>
                      )}

                    {/* Google Forms Section Tab Pill + Section Header Card */}
                    <div>
                      <div className="flex items-center justify-between">
                        <div className="inline-flex items-center gap-2 rounded-t-lg bg-indigo-600 px-3.5 py-1 text-xs font-medium text-white">
                          <span>
                            Sección {sIdx + 1} de {schema.sections.length}
                          </span>
                        </div>
                      </div>

                      <div
                        onClick={() => setActiveTarget({ sectionIdx: sIdx, fieldIdx: null })}
                        className={`relative rounded-b-xl rounded-tr-xl border bg-white px-6 pt-2 pb-5 shadow-xs transition ${
                          sIdx === 0 ? 'border-t-[8px] border-t-indigo-600' : 'border-t-4 border-t-indigo-500'
                        } ${
                          isSectionFocused
                            ? 'border-slate-200 border-l-[6px] border-l-[#4285F4] shadow-md'
                            : 'border-slate-200/90 hover:border-slate-300'
                        }`}
                      >
                        {/* Top Center 6-dot Drag Handle for Section (Google Forms style) */}
                        <div
                          onMouseDown={() => setArmedDragId(secDragArmKey)}
                          onMouseUp={() => setArmedDragId(null)}
                          title="Arrastrar para mover esta sección"
                          className="mx-auto mb-1 flex w-16 cursor-grab items-center justify-center rounded py-0.5 text-slate-300 hover:bg-slate-100 hover:text-slate-500 active:cursor-grabbing"
                        >
                          <GripHorizontal className="h-4 w-4" />
                        </div>

                        <div className="flex items-start justify-between gap-3">
                          <div className="flex-1 space-y-1.5">
                            <input
                              type="text"
                              value={section.title}
                              onChange={(e) => updateSection(sIdx, { title: e.target.value })}
                              placeholder="Título de la sección"
                              className="w-full border-0 border-b border-transparent bg-transparent pb-1 text-xl font-normal text-slate-900 transition focus:border-b-2 focus:border-indigo-600 focus:outline-none hover:border-slate-200"
                            />
                            {(isSectionFocused || Boolean(section.description)) && (
                              <input
                                type="text"
                                value={section.description || ''}
                                onChange={(e) => updateSection(sIdx, { description: e.target.value })}
                                placeholder="Descripción (opcional)"
                                className="w-full border-0 border-b border-slate-100 bg-transparent pb-1 text-xs text-slate-500 focus:border-indigo-500 focus:outline-none"
                              />
                            )}
                          </div>

                          {/* Minimalist Right Controls: Quick '+' and 3-dots '⋮' */}
                          <div className="relative flex items-center gap-1">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                addField(sIdx);
                              }}
                              title="Añadir pregunta en esta sección"
                              className="rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-indigo-600"
                            >
                              <Plus className="h-4 w-4" />
                            </button>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenMenuId((prev) => (prev === sectionMenuKey ? null : sectionMenuKey));
                              }}
                              title="Más opciones de sección"
                              className="rounded-full p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                            >
                              <MoreVertical className="h-4 w-4" />
                            </button>

                            {/* 3-Dots Dropdown Menu for Section */}
                            {openMenuId === sectionMenuKey && (
                              <div
                                onClick={(e) => e.stopPropagation()}
                                className="absolute right-0 top-10 z-30 w-64 rounded-xl border border-slate-200 bg-white py-1.5 text-xs shadow-xl"
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    setEditingConditionId(sectionCondKey);
                                  }}
                                  className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left font-medium text-slate-700 hover:bg-indigo-50 hover:text-indigo-700"
                                >
                                  <GitBranch className="h-4 w-4 text-indigo-600" />
                                  <span>
                                    {sectionCondSummary
                                      ? 'Editar condición de la sección'
                                      : 'Mostrar sección según respuestas'}
                                  </span>
                                </button>

                                {schema.sections.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      setReorderModalOpen(true);
                                    }}
                                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-slate-700 hover:bg-slate-50"
                                  >
                                    <Rows3 className="h-4 w-4 text-slate-400" />
                                    <span>Mover sección...</span>
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    duplicateSection(sIdx);
                                  }}
                                  className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-slate-700 hover:bg-slate-50"
                                >
                                  <Copy className="h-4 w-4 text-slate-400" />
                                  <span>Duplicar sección</span>
                                </button>

                                {sIdx > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      mergeSectionUp(sIdx);
                                    }}
                                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-slate-700 hover:bg-slate-50"
                                  >
                                    <ArrowUp className="h-4 w-4 text-slate-400" />
                                    <span>Combinar con la sección anterior</span>
                                  </button>
                                )}

                                {schema.sections.length > 1 && (
                                  <>
                                    <div className="my-1 border-t border-slate-100" />
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenMenuId(null);
                                        removeSection(sIdx);
                                      }}
                                      className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-red-600 hover:bg-red-50"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                      <span>Eliminar sección</span>
                                    </button>
                                  </>
                                )}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Collapsed Minimalist Summary Pill when Section has an active condition */}
                        {sectionCondSummary && !isEditingSecCond && (
                          <div className="mt-3 flex items-center gap-2">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingConditionId(sectionCondKey);
                              }}
                              className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50/70 px-3 py-1 text-[11px] font-medium text-indigo-800 hover:bg-indigo-100"
                            >
                              <GitBranch className="h-3 w-3 text-indigo-600" />
                              <span>Visible si: {sectionCondSummary}</span>
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                updateSection(sIdx, { visible_if: null });
                              }}
                              title="Quitar condición"
                              className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-red-600"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}

                        {/* Expanded Minimalist Condition Editor (only when opened via ⋮) */}
                        {isEditingSecCond && (
                          <MinimalConditionEditor
                            title="Mostrar esta sección si se cumple:"
                            visibleIf={section.visible_if}
                            candidateFields={otherSectionFields}
                            onChange={(next) => updateSection(sIdx, { visible_if: next })}
                            onClose={() => setEditingConditionId(null)}
                          />
                        )}
                      </div>
                    </div>

                    {/* Questions inside this Section */}
                    {!isDraggingThisSection && (
                      <div
                        onDragOver={(e) => {
                          if (draggingField && section.fields.length === 0) {
                            e.preventDefault();
                            setDropFieldTarget({ sIdx, fIdx: 0 });
                          }
                        }}
                        onDrop={(e) => {
                          if (draggingField && section.fields.length === 0) {
                            e.preventDefault();
                            moveField(draggingField.sIdx, draggingField.fIdx, sIdx, 0);
                            setDraggingField(null);
                            setDropFieldTarget(null);
                            setArmedDragId(null);
                          }
                        }}
                        className="space-y-3"
                      >
                        {section.fields.length === 0 ? (
                          <button
                            type="button"
                            onClick={() => addField(sIdx)}
                            className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white/70 py-4 text-xs font-medium text-slate-500 hover:border-indigo-400 hover:bg-white hover:text-indigo-600"
                          >
                            <Plus className="h-4 w-4" />
                            Hacé clic para agregar la primera pregunta de esta sección
                          </button>
                        ) : (
                          section.fields.map((field, fIdx) => {
                            const isFocused =
                              activeTarget.sectionIdx === sIdx && activeTarget.fieldIdx === fIdx;
                            const fieldMenuKey = `fld-menu-${sIdx}-${fIdx}`;
                            const fieldCondKey = `fld-cond-${field.key}`;
                            const fieldDragArmKey = `arm-fld-${sIdx}-${fIdx}`;
                            const otherFields = allFields.filter((f) => f.key !== field.key);
                            const fieldCondSummary = formatVisibleIfSummary(field.visible_if, allFields);
                            const isEditingFldCond = editingConditionId === fieldCondKey;

                            return (
                              <div
                                key={`${section.key}-${fIdx}`}
                                draggable={armedDragId === fieldDragArmKey}
                                onDragStart={(e) => {
                                  if (armedDragId !== fieldDragArmKey) return;
                                  e.stopPropagation();
                                  e.dataTransfer.effectAllowed = 'move';
                                  e.dataTransfer.setData('text/plain', `field:${sIdx}:${fIdx}`);
                                  setDraggingField({ sIdx, fIdx });
                                }}
                                onDragEnd={() => {
                                  setDraggingField(null);
                                  setDropFieldTarget(null);
                                  setArmedDragId(null);
                                }}
                                onDragOver={(e) => {
                                  if (draggingField) {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setDropFieldTarget({ sIdx, fIdx });
                                  }
                                }}
                                onDrop={(e) => {
                                  if (draggingField) {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    moveField(draggingField.sIdx, draggingField.fIdx, sIdx, fIdx);
                                    setDraggingField(null);
                                    setDropFieldTarget(null);
                                    setArmedDragId(null);
                                  }
                                }}
                                onClick={() => setActiveTarget({ sectionIdx: sIdx, fieldIdx: fIdx })}
                                className={`group relative rounded-xl border bg-white px-6 pt-2 pb-5 transition ${
                                  isFocused
                                    ? 'border-slate-200 border-l-[6px] border-l-[#4285F4] shadow-md'
                                    : 'cursor-pointer border-slate-200/90 shadow-2xs hover:border-slate-300'
                                } ${
                                  dropFieldTarget?.sIdx === sIdx &&
                                  dropFieldTarget?.fIdx === fIdx &&
                                  (draggingField?.sIdx !== sIdx || draggingField?.fIdx !== fIdx)
                                    ? 'ring-2 ring-indigo-500'
                                    : ''
                                }`}
                              >
                                {/* Top Center 6-Dot Drag Handle for Question (Google Forms style) */}
                                <div
                                  onMouseDown={(e) => {
                                    e.stopPropagation();
                                    setArmedDragId(fieldDragArmKey);
                                  }}
                                  onMouseUp={() => setArmedDragId(null)}
                                  title="Arrastrar pregunta"
                                  className={`mx-auto mb-1.5 flex w-14 cursor-grab items-center justify-center rounded py-0.5 text-slate-300 transition hover:bg-slate-100 hover:text-slate-500 active:cursor-grabbing ${
                                    isFocused ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                                  }`}
                                >
                                  <GripHorizontal className="h-4 w-4" />
                                </div>

                                {!isFocused ? (
                                  /* UNFOCUSED CALM VIEW (Zero Clutter, exact Google Forms feel) */
                                  <div className="space-y-3">
                                    <div className="flex items-start justify-between gap-2">
                                      <div className="text-sm font-medium text-slate-900">
                                        {field.label || 'Pregunta'}
                                        {field.required && <span className="ml-1 text-red-500">*</span>}
                                      </div>
                                      <div className="flex items-center gap-1.5">
                                        {field.is_scope_field && (
                                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                                            Segmentación
                                          </span>
                                        )}
                                        {fieldCondSummary && (
                                          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-medium text-indigo-700">
                                            <GitBranch className="h-2.5 w-2.5" />
                                            {fieldCondSummary}
                                          </span>
                                        )}
                                      </div>
                                    </div>

                                    {field.type === 'select' || field.type === 'multiselect' ? (
                                      <div className="space-y-2 pl-0.5">
                                        {(field.options || []).map((opt, oIdx) => (
                                          <div
                                            key={oIdx}
                                            className="flex items-center gap-2.5 text-xs text-slate-600"
                                          >
                                            <span
                                              className={`h-4 w-4 border border-slate-300 ${
                                                field.type === 'select' ? 'rounded-full' : 'rounded-xs'
                                              }`}
                                            />
                                            <span>{opt.label}</span>
                                          </div>
                                        ))}
                                      </div>
                                    ) : field.type === 'checkbox' ? (
                                      <div className="flex items-center gap-2.5 text-xs text-slate-500">
                                        <span className="h-4 w-4 rounded-xs border border-slate-300" />
                                        <span>Casilla de confirmación (Sí / No)</span>
                                      </div>
                                    ) : field.type === 'file' ? (
                                      <div className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-500">
                                        <Upload className="h-3.5 w-3.5" /> Añadir archivo
                                      </div>
                                    ) : (
                                      <div className="w-64 border-b border-dotted border-slate-300 pb-1 text-xs text-slate-400">
                                        {FIELD_TYPES.find((t) => t.value === field.type)?.label ||
                                          'Texto de respuesta'}
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  /* FOCUSED EDIT VIEW (Google Forms Active Card) */
                                  <div className="space-y-4">
                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                                      <div className="sm:col-span-8">
                                        <input
                                          type="text"
                                          value={field.label}
                                          placeholder="Pregunta"
                                          onChange={(e) =>
                                            updateField(sIdx, fIdx, { label: e.target.value })
                                          }
                                          onBlur={() => {
                                            if (field.key.startsWith('campo_') && field.label.trim()) {
                                              const base = slugifyKey(field.label);
                                              const used = new Set(
                                                allFields
                                                  .filter((_, idx) => idx !== allFields.indexOf(field))
                                                  .map((f) => f.key)
                                              );
                                              let candidate = base;
                                              let n = 2;
                                              while (used.has(candidate)) {
                                                candidate = `${base}_${n++}`;
                                              }
                                              updateField(sIdx, fIdx, { key: candidate });
                                            }
                                          }}
                                          className="w-full rounded-t-md border-0 border-b-2 border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-900 transition focus:border-indigo-600 focus:bg-slate-100/70 focus:outline-none"
                                        />
                                      </div>

                                      <div className="sm:col-span-4">
                                        <ModernSelect
                                          size="sm"
                                          value={field.type}
                                          onChange={(val) => {
                                            const type = val as FieldType;
                                            const patch: Partial<FormField> = { type };
                                            if (
                                              (type === 'select' || type === 'multiselect') &&
                                              !field.options?.length
                                            ) {
                                              patch.options = [{ value: 'opcion_1', label: 'Opción 1' }];
                                            }
                                            updateField(sIdx, fIdx, patch);
                                          }}
                                          options={FIELD_TYPES}
                                        />
                                      </div>
                                    </div>

                                    {/* Dynamic Body by Field Type */}
                                    {field.type === 'select' || field.type === 'multiselect' ? (
                                      <div className="space-y-2 pl-1">
                                        {(field.options || []).map((opt, oIdx) => (
                                          <div key={oIdx} className="flex items-center gap-2.5">
                                            <span
                                              className={`h-4 w-4 shrink-0 border border-slate-400 ${
                                                field.type === 'select' ? 'rounded-full' : 'rounded-xs'
                                              }`}
                                            />
                                            <input
                                              type="text"
                                              value={opt.label}
                                              placeholder={`Opción ${oIdx + 1}`}
                                              onChange={(e) => {
                                                const nextOpts = [...(field.options || [])];
                                                nextOpts[oIdx] = {
                                                  label: e.target.value,
                                                  value: slugifyKey(e.target.value),
                                                };
                                                updateField(sIdx, fIdx, { options: nextOpts });
                                              }}
                                              className="flex-1 border-0 border-b border-transparent py-1 text-sm text-slate-800 hover:border-slate-200 focus:border-b-2 focus:border-indigo-600 focus:outline-none"
                                            />
                                            {(field.options?.length || 0) > 1 && (
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  updateField(sIdx, fIdx, {
                                                    options: (field.options || []).filter(
                                                      (_, i) => i !== oIdx
                                                    ),
                                                  })
                                                }
                                                className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                                title="Quitar opción"
                                              >
                                                <X className="h-4 w-4" />
                                              </button>
                                            )}
                                          </div>
                                        ))}

                                        <div className="flex items-center gap-2.5 pt-1">
                                          <span
                                            className={`h-4 w-4 shrink-0 border border-dashed border-slate-300 ${
                                              field.type === 'select' ? 'rounded-full' : 'rounded-xs'
                                            }`}
                                          />
                                          <button
                                            type="button"
                                            onClick={() =>
                                              updateField(sIdx, fIdx, {
                                                options: [
                                                  ...(field.options || []),
                                                  {
                                                    value: `opcion_${(field.options?.length || 0) + 1}`,
                                                    label: `Opción ${(field.options?.length || 0) + 1}`,
                                                  },
                                                ],
                                              })
                                            }
                                            className="text-xs font-medium text-indigo-600 hover:underline"
                                          >
                                            Añadir opción
                                          </button>
                                        </div>
                                      </div>
                                    ) : field.type === 'file' ? (
                                      <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-500">
                                        El participante podrá adjuntar PDF o imagen (JPG/PNG, máx. 10 MB).
                                      </div>
                                    ) : (
                                      <div className="w-72 border-b border-dotted border-slate-300 pb-1 text-xs text-slate-400">
                                        {FIELD_TYPES.find((t) => t.value === field.type)?.label}
                                      </div>
                                    )}

                                    {/* Collapsed Condition Chip on Focused Question */}
                                    {fieldCondSummary && !isEditingFldCond && (
                                      <div className="flex items-center gap-2">
                                        <button
                                          type="button"
                                          onClick={() => setEditingConditionId(fieldCondKey)}
                                          className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50/70 px-3 py-1 text-[11px] font-medium text-indigo-800 hover:bg-indigo-100"
                                        >
                                          <GitBranch className="h-3 w-3 text-indigo-600" />
                                          <span>Visible si: {fieldCondSummary}</span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => updateField(sIdx, fIdx, { visible_if: null })}
                                          className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-red-600"
                                          title="Quitar condición"
                                        >
                                          <X className="h-3.5 w-3.5" />
                                        </button>
                                      </div>
                                    )}

                                    {/* Expanded Minimalist Condition Editor for Question */}
                                    {isEditingFldCond && (
                                      <MinimalConditionEditor
                                        title="Mostrar esta pregunta si:"
                                        visibleIf={field.visible_if}
                                        candidateFields={otherFields}
                                        onChange={(next) => updateField(sIdx, fIdx, { visible_if: next })}
                                        onClose={() => setEditingConditionId(null)}
                                      />
                                    )}

                                    {/* Google Forms Bottom Card Action Bar */}
                                    <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                                      <div>
                                        {field.is_scope_field && (
                                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                                            <Shield className="h-3 w-3 text-indigo-600" />
                                            Usado para segmentar permisos
                                          </span>
                                        )}
                                      </div>

                                      <div className="relative flex items-center gap-2">
                                        <button
                                          type="button"
                                          onClick={() => duplicateField(sIdx, fIdx)}
                                          title="Duplicar pregunta"
                                          className="rounded-full p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                                        >
                                          <Copy className="h-4 w-4" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => removeField(sIdx, fIdx)}
                                          title="Eliminar pregunta"
                                          className="rounded-full p-2 text-slate-500 hover:bg-red-50 hover:text-red-600"
                                        >
                                          <Trash2 className="h-4 w-4" />
                                        </button>

                                        <div className="mx-1 h-5 w-px bg-slate-200" />

                                        {/* Google Forms Pill Switch for 'Obligatorio' */}
                                        <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 select-none">
                                          <span>Obligatorio</span>
                                          <button
                                            type="button"
                                            role="switch"
                                            aria-checked={Boolean(field.required)}
                                            onClick={() =>
                                              updateField(sIdx, fIdx, { required: !field.required })
                                            }
                                            className={`relative inline-flex h-5 w-9 items-center rounded-full transition ${
                                              field.required ? 'bg-indigo-600' : 'bg-slate-300'
                                            }`}
                                          >
                                            <span
                                              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition ${
                                                field.required ? 'translate-x-4.5' : 'translate-x-1'
                                              }`}
                                            />
                                          </button>
                                        </label>

                                        {/* 3-Dots Menu for Question */}
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setOpenMenuId((prev) =>
                                              prev === fieldMenuKey ? null : fieldMenuKey
                                            );
                                          }}
                                          title="Más opciones"
                                          className="rounded-full p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                                        >
                                          <MoreVertical className="h-4 w-4" />
                                        </button>

                                        {openMenuId === fieldMenuKey && (
                                          <div
                                            onClick={(e) => e.stopPropagation()}
                                            className="absolute right-0 bottom-10 z-30 w-64 rounded-xl border border-slate-200 bg-white py-1.5 text-xs shadow-xl"
                                          >
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setOpenMenuId(null);
                                                setEditingConditionId(fieldCondKey);
                                              }}
                                              className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left font-medium text-slate-700 hover:bg-indigo-50 hover:text-indigo-700"
                                            >
                                              <GitBranch className="h-4 w-4 text-indigo-600" />
                                              <span>
                                                {fieldCondSummary
                                                  ? 'Editar condición de visibilidad'
                                                  : 'Mostrar pregunta según respuesta'}
                                              </span>
                                            </button>

                                            {field.type === 'select' && (
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  setOpenMenuId(null);
                                                  updateField(sIdx, fIdx, {
                                                    is_scope_field: !field.is_scope_field,
                                                  });
                                                }}
                                                className="flex w-full items-center justify-between px-3.5 py-2 text-left text-slate-700 hover:bg-slate-50"
                                              >
                                                <span className="flex items-center gap-2.5">
                                                  <Shield className="h-4 w-4 text-slate-400" />
                                                  Campo de segmentación (permisos)
                                                </span>
                                                {field.is_scope_field && (
                                                  <Check className="h-3.5 w-3.5 text-indigo-600" />
                                                )}
                                              </button>
                                            )}
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Mobile / Bottom Quick Actions */}
              <div className="flex flex-wrap justify-center gap-2 pt-2 md:hidden">
                <button
                  type="button"
                  onClick={() => addField(activeTarget.sectionIdx, activeTarget.fieldIdx ?? undefined)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-xs font-semibold text-indigo-700 shadow-xs"
                >
                  <PlusCircle className="h-4 w-4" /> Añadir pregunta
                </button>
                <button
                  type="button"
                  onClick={() => addSection(activeTarget.sectionIdx)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-xs"
                >
                  <Rows3 className="h-4 w-4" /> Añadir sección
                </button>
              </div>
            </div>

            {/* Signature Google Forms Sticky Vertical Floating Toolbar (Desktop) */}
            <aside className="sticky top-20 hidden flex-col items-center gap-2 rounded-xl border border-slate-200 bg-white p-2 shadow-md md:flex">
              <button
                type="button"
                onClick={() => addField(activeTarget.sectionIdx, activeTarget.fieldIdx ?? undefined)}
                title="Añadir pregunta"
                className="rounded-lg p-2.5 text-slate-600 transition hover:bg-indigo-50 hover:text-indigo-600"
              >
                <PlusCircle className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => addSection(activeTarget.sectionIdx)}
                title="Añadir nueva sección"
                className="rounded-lg p-2.5 text-slate-600 transition hover:bg-indigo-50 hover:text-indigo-600"
              >
                <Rows3 className="h-5 w-5" />
              </button>
              {schema.sections.length > 1 && (
                <button
                  type="button"
                  onClick={() => setReorderModalOpen(true)}
                  title="Mover / reordenar secciones"
                  className="rounded-lg p-2.5 text-slate-600 transition hover:bg-indigo-50 hover:text-indigo-600"
                >
                  <GripVertical className="h-5 w-5" />
                </button>
              )}
              <div className="my-0.5 h-px w-6 bg-slate-200" />
              <button
                type="button"
                onClick={() => setPreviewMode(true)}
                title="Vista previa del formulario"
                className="rounded-lg p-2.5 text-slate-600 transition hover:bg-indigo-50 hover:text-indigo-600"
              >
                <Eye className="h-5 w-5" />
              </button>
            </aside>
          </div>
        </div>
      )}

      {/* Google Forms 'Mover sección' Compact Drag & Drop Modal */}
      {reorderModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-1 flex items-center justify-between">
              <h4 className="text-base font-bold text-slate-900">Reordenar secciones</h4>
              <button
                type="button"
                onClick={() => setReorderModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mb-4 text-xs text-slate-500">
              Arrastrá las secciones para cambiar su orden, igual que en Google Forms.
            </p>

            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {schema.sections.map((sec, idx) => (
                <div
                  key={sec.key}
                  draggable
                  onDragStart={() => setModalDragIdx(idx)}
                  onDragEnd={() => setModalDragIdx(null)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (modalDragIdx !== null && modalDragIdx !== idx) {
                      moveSection(modalDragIdx, idx);
                    }
                    setModalDragIdx(null);
                  }}
                  className={`flex cursor-grab items-center justify-between gap-3 bg-white px-3.5 py-3 transition active:cursor-grabbing ${
                    modalDragIdx === idx ? 'bg-indigo-50 opacity-60' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-3 overflow-hidden">
                    <GripVertical className="h-4 w-4 shrink-0 text-slate-400" />
                    <div className="truncate">
                      <div className="truncate text-sm font-medium text-slate-800">{sec.title}</div>
                      <div className="text-[11px] text-slate-400">
                        Sección {idx + 1} de {schema.sections.length} • {sec.fields.length} preguntas
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveSection(idx, idx - 1)}
                      className="rounded p-1 text-slate-500 hover:bg-slate-200 disabled:opacity-30"
                      title="Subir sección"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === schema.sections.length - 1}
                      onClick={() => moveSection(idx, idx + 1)}
                      className="rounded p-1 text-slate-500 hover:bg-slate-200 disabled:opacity-30"
                      title="Bajar sección"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setReorderModalOpen(false)}
                className="rounded-lg bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Listo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
