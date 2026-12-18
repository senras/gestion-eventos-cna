export interface User {
  id: string;
  email: string;
  full_name: string;
  phone?: string | null;
  global_role: 'admin' | 'member' | string;
  staff_event_ids?: string[];
  is_active: boolean;
  created_at: string;
}

export interface SelectOption {
  value: string;
  label: string;
}

export interface VisibleIfRule {
  field: string;
  op: 'eq' | 'neq' | 'in' | 'is_true' | 'is_false' | 'not_empty';
  value?: unknown;
}

export interface VisibleIf {
  mode: 'all' | 'any';
  rules: VisibleIfRule[];
}

export type FieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'email'
  | 'phone'
  | 'date'
  | 'datetime'
  | 'select'
  | 'multiselect'
  | 'checkbox'
  | 'file';

export interface FormField {
  key: string;
  type: FieldType;
  label: string;
  required?: boolean;
  is_scope_field?: boolean;
  options?: SelectOption[];
  accept?: string[];
  max_size_mb?: number;
  visible_if?: VisibleIf | null;
}

export interface FormSection {
  key: string;
  title: string;
  description?: string;
  visible_if?: VisibleIf | null;
  fields: FormField[];
}

export interface FormSchema {
  version: number;
  sections: FormSection[];
}

export interface EventProfile {
  id: string;
  event_id: string;
  name: string;
  description?: string | null;
  max_capacity?: number | null;
  price_amount: string;
  price_currency: string;
  form_schema_json: FormSchema;
  sort_order: number;
}

export interface EventPaymentMethod {
  id: string;
  event_id: string;
  provider: string;
  display_name: string;
  is_active: boolean;
  config_json: Record<string, string>;
}

export interface EventItem {
  id: string;
  title: string;
  slug: string;
  description?: string | null;
  location?: string | null;
  starts_at?: string | null;
  ends_at?: string | null;
  status: string;
  config_json: Record<string, unknown>;
  created_at: string;
  profiles: EventProfile[];
  payment_methods: EventPaymentMethod[];
}

export interface PaymentItem {
  id: string;
  registration_id: string;
  payment_method_id: string;
  provider: string;
  amount: string;
  currency: string;
  status: string;
  external_reference?: string | null;
  receipt_file_id?: string | null;
  notes?: string | null;
  created_at: string;
}

export interface RegistrationItem {
  id: string;
  event_id: string;
  profile_id: string;
  managed_by_user_id: string;
  participant_full_name: string;
  participant_email?: string | null;
  participant_doc_id?: string | null;
  status: string;
  answers_json: Record<string, unknown>;
  scope_values_json: Record<string, unknown>;
  qr_token?: string | null;
  checked_in_at?: string | null;
  created_at: string;
  updated_at: string;
  profile_name?: string | null;
  event_title?: string | null;
  managed_by_name?: string | null;
  payments: PaymentItem[];
}

export interface CheckinResponse {
  status: 'checked_in' | 'already_checked_in';
  message: string;
  registration: RegistrationItem;
}
