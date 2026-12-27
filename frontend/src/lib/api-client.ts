import type {
  ExcludedDayEntry,
  LocalDevNote,
  LocalInternshipProfile,
  LocalStandupEntry,
  LocalTask,
  LocalTimeLog,
} from '@/db/keiro-db'

export interface ApiErrorPayload {
  code: string
  message: string
  fieldErrors?: Record<string, string[]>
}

export type ApiResult<T> =
  | { ok: true; data: T; meta?: Record<string, unknown> }
  | { ok: false; error: ApiErrorPayload }

export interface HealthData {
  status: 'ok' | 'degraded'
  service: string
  database: 'connected' | 'disconnected'
  timestamp: string
}

export interface InternshipProfileDto {
  id: string
  company_name: string
  supervisor_name: string
  role_title: string
  required_minutes: number
  default_break_minutes: number
  timezone: string
  start_date: string | null
  excluded_dates?: ExcludedDayEntry[]
  client_updated_at: string
}

export interface UserDto {
  id: string
  name: string
  email: string
  internship_profile?: InternshipProfileDto | null
  created_at: string | null
}

export interface AuthPayload {
  token: string
  user: UserDto
}

export interface SyncPushMutationDto {
  mutation_id: string
  entity_type: 'time_log' | 'standup_entry' | 'dev_note' | 'internship_profile' | 'task'
  entity_id: string
  operation: 'upsert' | 'delete'
  payload: Record<string, unknown>
  client_updated_at: string
}

export interface SyncOutcomeDto {
  mutation_id: string
  entity_id: string
  status: 'applied' | 'skipped_duplicate' | 'skipped_conflict' | 'rejected_forbidden'
  reason: string | null
}

export interface SyncPushResponse {
  outcomes: SyncOutcomeDto[]
  server_time: string
}

export interface SyncPullResponse {
  changes: {
    time_log?: LocalTimeLog[]
    standup_entry?: LocalStandupEntry[]
    dev_note?: LocalDevNote[]
    internship_profile?: LocalInternshipProfile[]
    task?: LocalTask[]
  }
  server_time: string
}

const TOKEN_STORAGE_KEY = 'keiro.auth.token'

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') || 'http://localhost:8001/api/v1'

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY)
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token)
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY)
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<ApiResult<T>> {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const token = getStoredToken()

  try {
    const response = await fetch(`${API_BASE_URL}${normalizedPath}`, {
      ...options,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    })

    const json = (await response.json()) as ApiResult<T>
    return json
  } catch {
    return {
      ok: false,
      error: {
        code: 'NETWORK_ERROR',
        message: 'Unable to reach Keiro API. Working in offline mode.',
      },
    }
  }
}

export function checkApiHealth(): Promise<ApiResult<HealthData>> {
  return apiRequest<HealthData>('/health')
}

export const authApi = {
  register(payload: {
    name: string
    email: string
    password: string
    password_confirmation: string
    device_name?: string
  }): Promise<ApiResult<AuthPayload>> {
    return apiRequest<AuthPayload>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  login(payload: {
    email: string
    password: string
    device_name?: string
  }): Promise<ApiResult<AuthPayload>> {
    return apiRequest<AuthPayload>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  me(): Promise<ApiResult<{ user: UserDto }>> {
    return apiRequest<{ user: UserDto }>('/auth/me')
  },

  logout(): Promise<ApiResult<{ logged_out: boolean }>> {
    return apiRequest<{ logged_out: boolean }>('/auth/logout', {
      method: 'POST',
    })
  },
}

export const profileApi = {
  get(): Promise<ApiResult<InternshipProfileDto>> {
    return apiRequest<InternshipProfileDto>('/profile')
  },

  update(payload: Partial<Omit<InternshipProfileDto, 'id' | 'client_updated_at'>>): Promise<ApiResult<InternshipProfileDto>> {
    return apiRequest<InternshipProfileDto>('/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
  },
}

export const syncApi = {
  push(mutations: SyncPushMutationDto[]): Promise<ApiResult<SyncPushResponse>> {
    return apiRequest<SyncPushResponse>('/sync', {
      method: 'POST',
      body: JSON.stringify({ mutations }),
    })
  },

  pull(since?: string | null): Promise<ApiResult<SyncPullResponse>> {
    const query = since ? `?since=${encodeURIComponent(since)}` : ''
    return apiRequest<SyncPullResponse>(`/sync${query}`)
  },
}
