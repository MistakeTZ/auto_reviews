import { useSyncExternalStore } from "react";
import { checkIsSpamApp } from "@/lib/isSpamApp";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "/api";
const AB_API = `${API_URL}/ab-tests`;

/** `message` is the server's own explanation (Russian), empty when there is none. */
export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function abFetch<T>(token: string | null, path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (typeof init.body === "string" && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  let res: Response;
  try {
    res = await fetch(`${AB_API}${path}`, { ...init, headers });
  } catch {
    throw new ApiError("", 0);
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new ApiError(typeof data?.detail === "string" ? data.detail : "", res.status);
  }
  return (await res.json()) as T;
}

/** Text for a failed request: the server's reason, or a generic one. */
export function errorText(error: unknown, t: (key: string) => string): string {
  if (error instanceof ApiError) {
    if (error.message) return error.message;
    if (error.status === 0) return t("auth.connectionError");
    if (error.status === 413) return t("abTests.photoTooLargeForUpload");
  }
  return t("common.error");
}

/** Photo urls from the API are relative to the API root; WB urls are absolute. */
export function photoSrc(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  return url.startsWith("http") ? url : `${API_URL}${url}`;
}

const noSubscribe = () => () => {};

/** Base path of the section: "/ab-tests" on the reSpam domain, "/spam/ab-tests" elsewhere. */
export function useAbBase(): string {
  return useSyncExternalStore(
    noSubscribe,
    () => (checkIsSpamApp() ? "/ab-tests" : "/spam/ab-tests"),
    () => "/ab-tests",
  );
}
