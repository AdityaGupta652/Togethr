const API_BASE = import.meta.env.VITE_API_URL || '/api/v1';

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let accessTokenGetter: () => string | null = () => null;
let refreshHandler: (() => Promise<string | null>) | null = null;

export function configureApiAuth(
  getToken: () => string | null,
  onRefresh: () => Promise<string | null>,
) {
  accessTokenGetter = getToken;
  refreshHandler = onRefresh;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { skipAuthRefresh?: boolean } = {},
): Promise<T> {
  const { skipAuthRefresh, headers, ...rest } = options;
  const token = accessTokenGetter();

  const buildHeaders = (bearer: string | null): HeadersInit => ({
    'Content-Type': 'application/json',
    ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}),
    ...(headers ?? {}),
  });

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...rest,
      credentials: 'include',
      headers: buildHeaders(token),
    });
  } catch {
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      'Unable to reach the TOGETHR backend server. Ensure the backend is running.',
    );
  }

  if (response.status === 401 && !skipAuthRefresh && refreshHandler) {
    const newToken = await refreshHandler();
    if (newToken) {
      response = await fetch(`${API_BASE}${path}`, {
        ...rest,
        credentials: 'include',
        headers: buildHeaders(newToken),
      });
    }
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.success) {
    throw new ApiError(
      response.status,
      payload?.error?.code || 'REQUEST_FAILED',
      payload?.error?.message || `Request failed with status ${response.status}`,
      payload?.error?.details,
    );
  }

  return payload.data as T;
}

function sendXhrFormData(
  url: string,
  formData: FormData,
  bearer: string | null,
  onProgress?: (percent: number) => void,
): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    xhr.withCredentials = true;
    if (bearer) xhr.setRequestHeader('Authorization', `Bearer ${bearer}`);

    if (onProgress) {
      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable && ev.total > 0) {
          onProgress(Math.min(100, Math.round((ev.loaded / ev.total) * 100)));
        }
      };
    }

    xhr.onload = () => resolve({ status: xhr.status, body: xhr.responseText });
    xhr.onerror = () =>
      reject(
        new ApiError(
          0,
          'NETWORK_ERROR',
          'Unable to upload file. Check your connection and file size.',
        ),
      );
    xhr.send(formData);
  });
}

export async function apiUploadFormData<T>(
  path: string,
  formData: FormData,
  onProgress?: (percent: number) => void,
): Promise<T> {
  const url = `${API_BASE}${path}`;
  let res = await sendXhrFormData(url, formData, accessTokenGetter(), onProgress);

  if (res.status === 401 && refreshHandler) {
    const newToken = await refreshHandler();
    if (newToken) {
      res = await sendXhrFormData(url, formData, newToken, onProgress);
    }
  }

  let payload: { success?: boolean; data?: T; error?: { code?: string; message?: string; details?: unknown } } | null = null;
  try {
    payload = JSON.parse(res.body);
  } catch {
    payload = null;
  }

  if (res.status < 200 || res.status >= 300 || !payload?.success) {
    throw new ApiError(
      res.status,
      payload?.error?.code || 'UPLOAD_FAILED',
      payload?.error?.message || `Upload failed with status ${res.status}`,
      payload?.error?.details,
    );
  }

  return payload.data as T;
}
