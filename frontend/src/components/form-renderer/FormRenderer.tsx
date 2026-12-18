import { useState } from 'react';
import { uploadFile } from '../../api/client';
import type { FormField, FormSchema, FormSection, VisibleIf, VisibleIfRule } from '../../api/types';
import { ModernSelect } from '../ui/ModernSelect';

function evalRule(rule: VisibleIfRule, answers: Record<string, unknown>): boolean {
  const actual = answers[rule.field];
  switch (rule.op) {
    case 'eq':
      return actual === rule.value;
    case 'neq':
      return actual !== rule.value;
    case 'in':
      return Array.isArray(rule.value) ? rule.value.includes(actual) : false;
    case 'is_true':
      return actual === true;
    case 'is_false':
      return Boolean(actual) === false;
    case 'not_empty':
      if (actual === null || actual === undefined) return false;
      if (typeof actual === 'string') return actual.trim().length > 0;
      if (Array.isArray(actual)) return actual.length > 0;
      return true;
    default:
      return true;
  }
}

function evalVisibleIf(visibleIf: VisibleIf | null | undefined, answers: Record<string, unknown>): boolean {
  if (!visibleIf || !visibleIf.rules?.length) {
    return true;
  }
  const results = visibleIf.rules.map((r) => evalRule(r, answers));
  return visibleIf.mode === 'any' ? results.some(Boolean) : results.every(Boolean);
}

export function isSectionVisible(section: FormSection, answers: Record<string, unknown>): boolean {
  return evalVisibleIf(section.visible_if, answers);
}

export function isFieldVisible(field: FormField, answers: Record<string, unknown>): boolean {
  return evalVisibleIf(field.visible_if, answers);
}

interface FormRendererProps {
  schema: FormSchema;
  answers: Record<string, unknown>;
  onChange: (nextAnswers: Record<string, unknown>) => void;
  disabled?: boolean;
}

export function FormRenderer({ schema, answers, onChange, disabled = false }: FormRendererProps) {
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [fileNames, setFileNames] = useState<Record<string, string>>({});
  const [fileError, setFileError] = useState<string | null>(null);

  const setField = (key: string, value: unknown) => {
    onChange({ ...answers, [key]: value });
  };

  const handleFileChange = async (field: FormField, file: File | null) => {
    if (!file) return;
    setFileError(null);
    setUploadingKey(field.key);
    try {
      const uploaded = await uploadFile(file, field.key);
      setField(field.key, uploaded.id);
      setFileNames((prev) => ({ ...prev, [field.key]: uploaded.original_filename }));
    } catch (err) {
      setFileError(err instanceof Error ? err.message : 'Error subiendo archivo');
    } finally {
      setUploadingKey(null);
    }
  };

  return (
    <div className="space-y-6">
      {fileError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
          {fileError}
        </div>
      )}
      {schema.sections.map((section) => {
        if (!isSectionVisible(section, answers)) return null;
        const visibleFields = section.fields.filter((f) => isFieldVisible(f, answers));
        if (visibleFields.length === 0) return null;

        return (
          <div key={section.key} className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="mb-4 border-b border-slate-100 pb-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-slate-800">{section.title}</h3>
                {section.visible_if?.rules?.length ? (
                  <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700">
                    Sección condicional
                  </span>
                ) : null}
              </div>
              {section.description && (
                <p className="mt-0.5 text-xs text-slate-500">{section.description}</p>
              )}
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {visibleFields.map((field) => {
                const value = answers[field.key];
                const isWide = field.type === 'textarea' || field.type === 'checkbox' || field.type === 'file';

                return (
                  <div key={field.key} className={isWide ? 'md:col-span-2' : ''}>
                    {field.type !== 'checkbox' && (
                      <label className="mb-1.5 block text-sm font-medium text-slate-700">
                        {field.label}
                        {field.required && <span className="ml-1 text-red-500">*</span>}
                        {field.visible_if && (
                          <span className="ml-2 rounded bg-indigo-50 px-1.5 py-0.5 text-[11px] font-normal text-indigo-700">
                            Condicional
                          </span>
                        )}
                      </label>
                    )}

                    {field.type === 'text' || field.type === 'email' || field.type === 'phone' ? (
                      <input
                        type={field.type === 'phone' ? 'tel' : field.type}
                        disabled={disabled}
                        required={field.required}
                        value={String(value ?? '')}
                        onChange={(e) => setField(field.key, e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-100"
                      />
                    ) : field.type === 'number' ? (
                      <input
                        type="number"
                        disabled={disabled}
                        required={field.required}
                        value={value === undefined || value === null ? '' : String(value)}
                        onChange={(e) => setField(field.key, e.target.value === '' ? '' : Number(e.target.value))}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-100"
                      />
                    ) : field.type === 'date' ? (
                      <input
                        type="date"
                        disabled={disabled}
                        required={field.required}
                        value={String(value ?? '')}
                        onChange={(e) => setField(field.key, e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-100"
                      />
                    ) : field.type === 'datetime' ? (
                      <input
                        type="datetime-local"
                        disabled={disabled}
                        required={field.required}
                        value={String(value ?? '')}
                        onChange={(e) => setField(field.key, e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-100"
                      />
                    ) : field.type === 'textarea' ? (
                      <textarea
                        rows={3}
                        disabled={disabled}
                        required={field.required}
                        value={String(value ?? '')}
                        onChange={(e) => setField(field.key, e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-100"
                      />
                    ) : field.type === 'select' ? (
                      <ModernSelect
                        disabled={disabled}
                        value={String(value ?? '')}
                        onChange={(val) => setField(field.key, val)}
                        placeholder="Seleccionar..."
                        options={(field.options || []).map((opt) => ({
                          value: opt.value,
                          label: opt.label,
                        }))}
                      />
                    ) : field.type === 'multiselect' ? (
                      <div className="flex flex-wrap gap-2">
                        {(field.options || []).map((opt) => {
                          const current = Array.isArray(value) ? (value as string[]) : [];
                          const checked = current.includes(opt.value);
                          return (
                            <label
                              key={opt.value}
                              className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5 text-sm hover:bg-slate-50"
                            >
                              <input
                                type="checkbox"
                                disabled={disabled}
                                checked={checked}
                                onChange={(e) => {
                                  const next = e.target.checked
                                    ? [...current, opt.value]
                                    : current.filter((v) => v !== opt.value);
                                  setField(field.key, next);
                                }}
                              />
                              {opt.label}
                            </label>
                          );
                        })}
                      </div>
                    ) : field.type === 'checkbox' ? (
                      <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100">
                        <input
                          type="checkbox"
                          disabled={disabled}
                          checked={value === true}
                          onChange={(e) => setField(field.key, e.target.checked)}
                          className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <span>
                          {field.label}
                          {field.required && <span className="ml-1 text-red-500">*</span>}
                        </span>
                      </label>
                    ) : field.type === 'file' ? (
                      <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3">
                        <input
                          type="file"
                          disabled={disabled || uploadingKey === field.key}
                          accept={(field.accept || ['image/jpeg', 'image/png', 'application/pdf']).join(',')}
                          onChange={(e) => handleFileChange(field, e.target.files?.[0] || null)}
                          className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-indigo-600 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-indigo-700"
                        />
                        {uploadingKey === field.key && (
                          <p className="mt-1.5 text-xs text-indigo-600">Subiendo archivo...</p>
                        )}
                        {Boolean(value) && uploadingKey !== field.key && (
                          <p className="mt-1.5 text-xs font-medium text-emerald-700">
                            Archivo cargado: {fileNames[field.key] || String(value)}
                          </p>
                        )}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
