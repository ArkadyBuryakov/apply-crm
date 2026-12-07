# 0036. Public document links

- Status: Accepted (extends 0006, 0025)
- Date: 2026-12-04

## Context
Some applications want a link to the resume rather than an attachment: a form field, a LinkedIn message, an email
that should stay small. Downloads go through the API and need a signed-in project member (0006), so there was no way
to hand a resume to someone outside the project. The link should look like a file, e.g.
`https://resume.example.com/<token>/Jane Doe - Acme - Backend Engineer.pdf`, and must not expose the rest of the app.

## Decision
- **A link publishes one version.** `document_version` gets `public_token` (16 URL-safe characters, 96 random bits,
  unique) and `published_at`. A version has at most one link; publishing it again returns the same link. As with
  action attachments, the recipient sees exactly the version that was sent, and a new version needs its own link.
- **Only versions with a PDF** (a compiled LaTeX version or an uploaded PDF) can be published. Only the PDF is served,
  never the LaTeX source or other files.
- **Unpublishing** clears the token: the link stops working, and publishing again makes a new one. Deleting the
  document also stops its links (soft delete; restoring the document brings them back).
- **The file name in the link is cosmetic.** It is the document's download name. A request with another name (the
  document was renamed since) redirects to the current one, so links sent earlier keep working.
- **Routing.** Links are served at `/public/documents/<token>/<name>.pdf` on `PUBLIC_URL`. With
  `PUBLIC_DOCUMENTS_URL` set to an origin on another host, links use that origin (`<origin>/<token>/<name>.pdf`), and
  a middleware that runs before every other route answers requests for that host with published PDFs only, and
  404 for anything else: no API, auth, MCP or SPA on that host. Both hosts point at the same `api` service.
- Responses: `inline` disposition with the download name, `cache-control: no-cache` (so unpublishing takes effect),
  `x-robots-tag: noindex`.
- `publishDocumentVersion` and `unpublishDocumentVersion` need `document:update` and are MCP tools; version
  summaries carry `publicUrl` and `publishedAt`. Both are audited as `documentVersion` updates.
- Publication state is not part of project export (0017): an imported project starts with nothing published.

## Consequences
- This is the first data readable without signing in. Anyone holding a link can read that PDF, which is the point;
  the token is unguessable, and nothing lists published documents publicly.
- Opening a link is not recorded. View tracking would need a table and a decision about what to store about viewers.
