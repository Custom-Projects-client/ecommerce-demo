import axios, { AxiosError } from 'axios';
import { versionMediaUrls } from '@/lib/media';

/** All requests go to the same origin (/api) — proxied by Vite in dev and nginx in Docker. */
export const http = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  withCredentials: true,
  timeout: 20_000,
});

// Version generated-media URLs so browsers never show stale cached artwork.
http.interceptors.response.use((res) => {
  res.data = versionMediaUrls(res.data);
  return res;
});

export interface ApiErrorBody {
  error?: { code?: string; message?: string; fields?: { path: string; message: string }[] };
}

export function errorMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (err instanceof AxiosError) {
    if (!err.response) return 'We could not reach the server. Check your connection and try again.';
    return (err.response.data as ApiErrorBody)?.error?.message ?? fallback;
  }
  if (err instanceof Error) return err.message;
  return fallback;
}

export function errorCode(err: unknown): string | undefined {
  return err instanceof AxiosError ? (err.response?.data as ApiErrorBody)?.error?.code : undefined;
}

export function errorStatus(err: unknown): number | undefined {
  return err instanceof AxiosError ? err.response?.status : undefined;
}

/** Field-level validation messages keyed by field path, for forms. */
export function fieldErrors(err: unknown): Record<string, string> {
  if (!(err instanceof AxiosError)) return {};
  const fields = (err.response?.data as ApiErrorBody)?.error?.fields ?? [];
  return Object.fromEntries(fields.map((f) => [f.path, f.message]));
}
