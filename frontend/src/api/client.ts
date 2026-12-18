const TOKEN_KEY = 'ge_access_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`/api/v1${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let message = `Error ${res.status}`;
    try {
      const data = await res.json();
      if (Array.isArray(data.detail)) {
        message = data.detail.join(' ');
      } else if (typeof data.detail === 'string') {
        message = data.detail;
      }
    } catch {
      // ignore non-json error
    }
    throw new Error(message);
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return res.json() as Promise<T>;
}

export async function apiFetchBlob(path: string): Promise<Blob> {
  const token = getStoredToken();
  const headers = new Headers();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  const res = await fetch(`/api/v1${path}`, { headers });
  if (!res.ok) {
    throw new Error(`No se pudo descargar el recurso (${res.status})`);
  }
  return res.blob();
}

export async function uploadFile(file: File, fieldKey: string, registrationId?: string): Promise<{
  id: string;
  original_filename: string;
  mime_type: string;
  size_bytes: number;
}> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('field_key', fieldKey);
  if (registrationId) {
    formData.append('registration_id', registrationId);
  }
  return apiRequest('/files/upload', {
    method: 'POST',
    body: formData,
  });
}
