// Public links to document PDFs (ADR 0036): <origin>/<token>/<file name>.pdf, readable without signing in.
import { randomBytes } from "node:crypto";
import type { Env } from "../env.js";

/** Path prefix of public links on the app's own origin. */
export const PUBLIC_DOCUMENTS_PATH = "/public/documents";

/** 96 random bits, URL-safe: 16 characters. */
export const newPublicToken = () => randomBytes(12).toString("base64url");

/** Where public links point: PUBLIC_DOCUMENTS_URL when set, otherwise a path on PUBLIC_URL. */
export function publicLinkBase(env: Pick<Env, "PUBLIC_URL" | "PUBLIC_DOCUMENTS_URL">) {
  return (env.PUBLIC_DOCUMENTS_URL ?? new URL(PUBLIC_DOCUMENTS_PATH, env.PUBLIC_URL).toString()).replace(/\/+$/, "");
}

/** The host that serves only public links, when PUBLIC_DOCUMENTS_URL names a host of its own. */
export function publicLinkHost(env: Pick<Env, "PUBLIC_URL" | "PUBLIC_DOCUMENTS_URL">) {
  if (!env.PUBLIC_DOCUMENTS_URL) return null;
  const host = new URL(env.PUBLIC_DOCUMENTS_URL).host.toLowerCase();
  return host === new URL(env.PUBLIC_URL).host.toLowerCase() ? null : host;
}

/** The PDF's file name: the document's download name, otherwise the version's file name. */
export function pdfFileName(downloadName: string | null, filename: string) {
  return downloadName ? `${downloadName}.pdf` : `${filename.replace(/\.[^.]+$/, "") || "document"}.pdf`;
}

export function publicUrl(
  env: Pick<Env, "PUBLIC_URL" | "PUBLIC_DOCUMENTS_URL">,
  token: string | null,
  downloadName: string | null,
  filename: string,
) {
  if (!token) return null;
  return `${publicLinkBase(env)}/${token}/${encodeURIComponent(pdfFileName(downloadName, filename))}`;
}
