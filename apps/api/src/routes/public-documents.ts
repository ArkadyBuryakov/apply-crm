// Published document PDFs, readable without signing in (ADR 0036).
import { document, documentVersion } from "@crm/db";
import type { OpenAPIHono } from "@hono/zod-openapi";
import { and, eq, isNull } from "drizzle-orm";
import type { Context } from "hono";
import type { AppEnv } from "../http/types.js";
import { PUBLIC_DOCUMENTS_PATH, pdfFileName, publicLinkHost } from "../services/public-links.js";
import { contentDisposition, pdfKeyOf } from "./documents.js";

const TOKEN = /^[A-Za-z0-9_-]{16}$/;

const notFound = (c: Context<AppEnv>) => c.text("Not found", 404, { "x-robots-tag": "noindex" });

/**
 * Serves the PDF published under `token`. A link whose file name is not the document's current one (it was renamed
 * since) redirects to the current name, so links sent earlier keep working.
 */
async function servePublicPdf(c: Context<AppEnv>, prefix: string, token: string, name: string) {
  if (!TOKEN.test(token)) return notFound(c);
  const { db, services } = c.var.deps;
  const [row] = await db
    .select({ version: documentVersion, downloadName: document.downloadName })
    .from(documentVersion)
    .innerJoin(document, eq(document.id, documentVersion.documentId))
    .where(and(eq(documentVersion.publicToken, token), isNull(document.deletedAt)));
  const key = row ? pdfKeyOf(row.version) : null;
  if (!row || !key) return notFound(c);

  const fileName = pdfFileName(row.downloadName, row.version.filename);
  if (name !== fileName) {
    return c.redirect(`${prefix}/${token}/${encodeURIComponent(fileName)}`, 302);
  }
  const bytes = await services.blobs.get(key);
  if (!bytes) return notFound(c);
  return new Response(c.req.method === "HEAD" ? null : bytes, {
    headers: {
      "content-type": "application/pdf",
      "content-length": String(bytes.byteLength),
      "content-disposition": contentDisposition("inline", fileName),
      "cache-control": "no-cache",
      "x-content-type-options": "nosniff",
      "x-robots-tag": "noindex",
    },
  });
}

function decode(segment: string) {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}

/** Public links under the app's own origin, and the whole of the public-links host when one is configured. */
export function registerPublicDocumentRoutes(app: OpenAPIHono<AppEnv>, env: AppEnv["Variables"]["deps"]["env"]) {
  const host = publicLinkHost(env);
  if (host) {
    // Must run before every other route: on this host nothing but published PDFs is served.
    app.use("*", async (c, next) => {
      if (new URL(c.req.url).host.toLowerCase() !== host) return next();
      const match = /^\/([^/]+)\/([^/]+)$/.exec(c.req.path);
      const token = match ? decode(match[1]!) : null;
      const name = match ? decode(match[2]!) : null;
      if ((c.req.method !== "GET" && c.req.method !== "HEAD") || token === null || name === null) return notFound(c);
      return servePublicPdf(c, "", token, name);
    });
  }
  app.get(`${PUBLIC_DOCUMENTS_PATH}/:token/:name`, (c) =>
    servePublicPdf(c, PUBLIC_DOCUMENTS_PATH, c.req.param("token"), c.req.param("name")),
  );
}
