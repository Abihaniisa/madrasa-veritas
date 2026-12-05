/**
 * Client-side HTTP layer.
 * Every call to the school's own backend goes through here.
 * Nothing Veritas-specific lives in this file.
 */

export type Gender = 'Male' | 'Female';

export interface Student {
  id: string;
  name: string;
  nin: string;
  phone: string;
  gender: Gender;
  className: string;
  regNo: string;
  enrolledAt: string;
  session: string;
  mode: string;
}

export interface EnrollInput {
  name: string;
  nin: string;
  phone: string;
  gender: Gender;
  className: string;
}

export type UpdateInput = Partial<EnrollInput>;

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error((body as { error?: string }).error || res.statusText);
  }
  return res.json() as Promise<T>;
}

export const api = {
  login: (email: string, password: string) =>
    request<{ ok: true }>('/api/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  logout: () => request<{ ok: true }>('/api/logout', { method: 'POST' }),

  me: () => request<{ email: string }>('/api/me'),

  listStudents: () => request<Student[]>('/api/students'),

  getStudent: (id: string) => request<Student>(`/api/students/${id}`),

  enroll: (input: EnrollInput) =>
    request<Student>('/api/students', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  update: (id: string, patch: UpdateInput) =>
    request<Student>(`/api/students/${id}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  remove: (id: string) =>
    request<{ ok: true }>(`/api/students/${id}`, { method: 'DELETE' }),
};
