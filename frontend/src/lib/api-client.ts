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

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') || 'http://localhost:8001/api/v1'

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<ApiResult<T>> {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`

  try {
    const response = await fetch(`${API_BASE_URL}${normalizedPath}`, {
      ...options,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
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
