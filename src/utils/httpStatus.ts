/** HTTP status code reference data and the pure helpers behind the HTTP Status Lookup tool. */

export type StatusClass = '1xx' | '2xx' | '3xx' | '4xx' | '5xx'

export interface StatusRow {
  code: number
  label: string
  category: string
  /** Plain-English meaning (one sentence). */
  meaning: string
  /** When a server should send it. */
  usage: string
  /** Typical reasons a client sees it. */
  causes: string[]
  /** What to check or do next. */
  fix: string[]
  related: number[]
  /** RFC reference, plain text. */
  rfc: string
}

export const STATUS_CLASSES: ReadonlyArray<{ id: StatusClass; label: string; category: string }> = [
  { id: '1xx', label: 'Informational', category: 'Informational' },
  { id: '2xx', label: 'Success', category: 'Success' },
  { id: '3xx', label: 'Redirection', category: 'Redirection' },
  { id: '4xx', label: 'Client error', category: 'Client Error' },
  { id: '5xx', label: 'Server error', category: 'Server Error' },
]

/** Codes pinned in the "Most used" row. */
export const MOST_USED: readonly number[] = [200, 201, 204, 301, 302, 304, 400, 401, 403, 404, 429, 500, 502, 503]

export const STATUSES: StatusRow[] = [
  {
    code: 100, label: 'Continue', category: 'Informational',
    meaning: 'The server received the initial request headers and expects the client to continue.',
    usage: 'Sent in response to a request with an Expect: 100-continue header, so the client knows it can go ahead and send the body.',
    causes: ['The client sent Expect: 100-continue before uploading a large body.'],
    fix: ['Nothing to fix. Send the request body; the final status code follows.'],
    related: [101, 200], rfc: 'RFC 9110 section 15.2.1',
  },
  {
    code: 101, label: 'Switching Protocols', category: 'Informational',
    meaning: 'The server is switching protocols as requested by the client.',
    usage: 'Sent when the server agrees to an Upgrade request, for example when a WebSocket handshake succeeds.',
    causes: ['The client sent an Upgrade header, such as Upgrade: websocket.'],
    fix: ['Nothing to fix. The connection now speaks the new protocol.'],
    related: [100, 200], rfc: 'RFC 9110 section 15.2.2',
  },
  {
    code: 200, label: 'OK', category: 'Success',
    meaning: 'The request succeeded and the server returned the expected response.',
    usage: 'The default success response. For GET it carries the resource, for POST it usually carries the result of the action.',
    causes: ['A normal, successful request.'],
    fix: ['Nothing to fix. If the body is not what you expected, check the URL, query string and Accept header.'],
    related: [201, 204, 202], rfc: 'RFC 9110 section 15.3.1',
  },
  {
    code: 201, label: 'Created', category: 'Success',
    meaning: 'A new resource was created successfully.',
    usage: 'Return it after a POST or PUT that created a resource, ideally with a Location header pointing at the new resource.',
    causes: ['A POST or PUT request created a new resource.'],
    fix: ['Nothing to fix. Read the Location header to find the new resource.'],
    related: [200, 202, 204], rfc: 'RFC 9110 section 15.3.2',
  },
  {
    code: 202, label: 'Accepted', category: 'Success',
    meaning: 'The request was accepted for processing but has not completed yet.',
    usage: 'Use it for asynchronous work such as queued jobs, where the outcome is not known when the response is sent.',
    causes: ['The server queued the work to process later.'],
    fix: ['Poll a status endpoint or wait for a callback if the API provides one.'],
    related: [200, 201, 204], rfc: 'RFC 9110 section 15.3.3',
  },
  {
    code: 204, label: 'No Content', category: 'Success',
    meaning: 'The request succeeded but there is no response body to return.',
    usage: 'Common for DELETE, and for PUT or PATCH when there is nothing to send back. The response must not contain a body.',
    causes: ['The action succeeded and the server has no content to return.'],
    fix: ['Nothing to fix. Do not try to parse a JSON body from it.'],
    related: [200, 201, 304], rfc: 'RFC 9110 section 15.3.5',
  },
  {
    code: 301, label: 'Moved Permanently', category: 'Redirection',
    meaning: 'The resource now lives at a different permanent URL.',
    usage: 'Use it when a URL has moved for good. Clients and search engines may update their links. Some clients change POST to GET when following it; use 308 to keep the method.',
    causes: ['The page was moved, or the server redirects http to https or adds or removes www.'],
    fix: ['Request the URL in the Location header directly and update stored links.', 'If a POST body is lost, the server should use 308.'],
    related: [308, 302, 307], rfc: 'RFC 9110 section 15.4.2',
  },
  {
    code: 302, label: 'Found', category: 'Redirection',
    meaning: 'The resource is temporarily available at a different URL.',
    usage: 'Use it for a temporary redirect. Clients keep using the original URL for future requests. Some clients change POST to GET; use 307 to keep the method.',
    causes: ['A temporary redirect, often after a login or from a short link.'],
    fix: ['Follow the Location header. Use curl -L to follow redirects automatically.'],
    related: [307, 301, 308], rfc: 'RFC 9110 section 15.4.3',
  },
  {
    code: 304, label: 'Not Modified', category: 'Redirection',
    meaning: 'Cached content is still fresh, so the client can reuse it.',
    usage: 'Sent in reply to a conditional request (If-None-Match or If-Modified-Since) when the resource has not changed. It has no body.',
    causes: ['The browser revalidated a cached copy using an ETag or Last-Modified value.'],
    fix: ['Nothing to fix; caching is working. To see fresh content, hard-reload or disable the cache in DevTools.'],
    related: [200, 204], rfc: 'RFC 9110 section 15.4.5',
  },
  {
    code: 307, label: 'Temporary Redirect', category: 'Redirection',
    meaning: 'Repeat the request at another URL using the same method.',
    usage: 'Like 302, but the client must not change the method or body when repeating the request.',
    causes: ['A temporary redirect where a POST or PUT must stay a POST or PUT.'],
    fix: ['Resend the same request, with the same method and body, to the Location URL.'],
    related: [302, 308, 301], rfc: 'RFC 9110 section 15.4.8',
  },
  {
    code: 308, label: 'Permanent Redirect', category: 'Redirection',
    meaning: 'Repeat the request at a new permanent URL using the same method.',
    usage: 'Like 301, but the client must not change the method or body when repeating the request.',
    causes: ['A resource moved for good and non-GET methods must keep working.'],
    fix: ['Resend the same request, with the same method and body, to the Location URL and update stored links.'],
    related: [301, 307, 302], rfc: 'RFC 9110 section 15.4.9',
  },
  {
    code: 400, label: 'Bad Request', category: 'Client Error',
    meaning: 'The request was malformed or invalid.',
    usage: 'A catch-all for a request the server cannot process because of a client mistake, such as bad syntax or an invalid message.',
    causes: ['Malformed JSON or a broken URL.', 'Missing or invalid headers or parameters.'],
    fix: ['Check the request syntax, headers and body against the API docs.', 'Read the error body; many APIs say which field is wrong.'],
    related: [422, 401, 404], rfc: 'RFC 9110 section 15.5.1',
  },
  {
    code: 401, label: 'Unauthorized', category: 'Client Error',
    meaning: 'Authentication is required or the supplied credentials are invalid.',
    usage: 'Send it with a WWW-Authenticate header when the request lacks valid credentials. The name is misleading: it means unauthenticated.',
    causes: ['No Authorization header, or an expired or wrong token.'],
    fix: ['Send valid credentials, for example a fresh Bearer token.', 'If you are signed in but still blocked, you are probably looking at 403.'],
    related: [403, 400, 404], rfc: 'RFC 9110 section 15.5.2',
  },
  {
    code: 403, label: 'Forbidden', category: 'Client Error',
    meaning: 'The client is authenticated but is not allowed to access the resource.',
    usage: 'The server understood the request but refuses to fulfil it. Sending credentials again will not help.',
    causes: ['The account lacks the needed permission or role.', 'An IP, CORS or firewall rule blocks the request.'],
    fix: ['Check the permissions of the account or token.', 'Check access rules in the server or gateway.'],
    related: [401, 404, 429], rfc: 'RFC 9110 section 15.5.4',
  },
  {
    code: 404, label: 'Not Found', category: 'Client Error',
    meaning: 'The requested resource could not be found.',
    usage: 'Use it when the server has no current resource at that URL, or does not want to reveal that one exists.',
    causes: ['A typo in the URL or a wrong path.', 'The resource was deleted or never existed.'],
    fix: ['Check the URL, base path and ID.', 'If the resource is gone for good, 410 says so explicitly.'],
    related: [410, 403, 405], rfc: 'RFC 9110 section 15.5.5',
  },
  {
    code: 405, label: 'Method Not Allowed', category: 'Client Error',
    meaning: 'The endpoint exists but does not allow that HTTP method.',
    usage: 'Must include an Allow header listing the methods the resource supports.',
    causes: ['Using POST on a read-only endpoint, or GET on an endpoint that expects POST.'],
    fix: ['Read the Allow response header and use one of the listed methods.'],
    related: [404, 400, 501], rfc: 'RFC 9110 section 15.5.6',
  },
  {
    code: 409, label: 'Conflict', category: 'Client Error',
    meaning: 'The request conflicts with the current state of the resource.',
    usage: 'Use it when the request cannot succeed because of the resource state, such as an edit conflict or a duplicate.',
    causes: ['Creating something that already exists.', 'Editing a stale version of a resource.'],
    fix: ['Fetch the current state, resolve the conflict and send the request again.'],
    related: [400, 422, 404], rfc: 'RFC 9110 section 15.5.10',
  },
  {
    code: 410, label: 'Gone', category: 'Client Error',
    meaning: 'The resource used to exist but has been permanently removed.',
    usage: 'Like 404, but states that the removal is intentional and permanent, with no forwarding address.',
    causes: ['The resource was deliberately and permanently removed.'],
    fix: ['Stop requesting it and remove links to it.'],
    related: [404, 301], rfc: 'RFC 9110 section 15.5.11',
  },
  {
    code: 422, label: 'Unprocessable Content', category: 'Client Error',
    meaning: 'The payload is syntactically valid but semantically invalid.',
    usage: 'The server understands the content type and the syntax is correct, but it cannot process the instructions. Many APIs use it for validation errors.',
    causes: ['Well-formed JSON with invalid values, such as a malformed email or a missing required field.'],
    fix: ['Read the error details and correct the invalid fields.'],
    related: [400, 409], rfc: 'RFC 9110 section 15.5.21',
  },
  {
    code: 429, label: 'Too Many Requests', category: 'Client Error',
    meaning: 'The client exceeded a rate limit and should retry later.',
    usage: 'Send it when a client has made too many requests in a given time. It may include a Retry-After header.',
    causes: ['Too many requests in a short time, or a loop that retries without delay.'],
    fix: ['Wait for the time in Retry-After if present.', 'Slow down, batch requests, or retry with exponential backoff.'],
    related: [503, 403], rfc: 'RFC 6585 section 4',
  },
  {
    code: 500, label: 'Internal Server Error', category: 'Server Error',
    meaning: 'The server hit an unexpected condition while processing the request.',
    usage: 'The generic server-side failure when no more specific 5xx code fits.',
    causes: ['An unhandled exception or bug in the server code.', 'A broken dependency, such as a database.'],
    fix: ['Check the server logs for the stack trace.', 'If the request is valid, retry later and report the bug to the service owner.'],
    related: [502, 503, 501], rfc: 'RFC 9110 section 15.6.1',
  },
  {
    code: 501, label: 'Not Implemented', category: 'Server Error',
    meaning: 'The server does not support the requested functionality.',
    usage: 'Use it when the server does not recognise the request method or cannot fulfil it for any resource.',
    causes: ['An unsupported HTTP method.'],
    fix: ['Use a method the server supports.'],
    related: [405, 500], rfc: 'RFC 9110 section 15.6.2',
  },
  {
    code: 502, label: 'Bad Gateway', category: 'Server Error',
    meaning: 'An upstream server returned an invalid response.',
    usage: 'Sent by a gateway or proxy that received an invalid response from the server behind it.',
    causes: ['The upstream app crashed or returned garbage.', 'A reverse proxy cannot reach the application.'],
    fix: ['Check that the upstream service is running and healthy.', 'Look at the proxy and upstream logs.'],
    related: [504, 503, 500], rfc: 'RFC 9110 section 15.6.3',
  },
  {
    code: 503, label: 'Service Unavailable', category: 'Server Error',
    meaning: 'The server is temporarily unable to handle the request.',
    usage: 'Use it for overload or maintenance. It may include a Retry-After header saying when to try again.',
    causes: ['The server is overloaded or down for maintenance.'],
    fix: ['Retry after the time in Retry-After, or with backoff.', 'If you run the service, check capacity and health checks.'],
    related: [429, 502, 504], rfc: 'RFC 9110 section 15.6.4',
  },
  {
    code: 504, label: 'Gateway Timeout', category: 'Server Error',
    meaning: 'An upstream service took too long to respond.',
    usage: 'Sent by a gateway or proxy that did not get a timely response from the server behind it.',
    causes: ['A slow upstream or database query.', 'A proxy timeout that is shorter than the work takes.'],
    fix: ['Speed up or move long work to a background job.', 'Check the timeouts configured on the proxy and upstream.'],
    related: [502, 503, 500], rfc: 'RFC 9110 section 15.6.5',
  },
]

export function classOf(code: number): StatusClass {
  return `${Math.floor(code / 100)}xx` as StatusClass
}

export function findStatus(code: number, list: StatusRow[] = STATUSES): StatusRow | undefined {
  return list.find((s) => s.code === code)
}

export type ClassFilter = StatusClass | 'all'

/** Filters by class and by a free-text query matching code, name, category and description. "4xx" matches a whole class. */
export function filterStatuses(query: string, cls: ClassFilter, list: StatusRow[] = STATUSES): StatusRow[] {
  const q = query.trim().toLowerCase()
  const classQuery = /^[1-5]xx$/.test(q)
  return list.filter((s) => {
    if (cls !== 'all' && classOf(s.code) !== cls) return false
    if (!q) return true
    if (classQuery) return classOf(s.code) === q
    return [String(s.code), s.label, s.category, s.meaning].some((f) => f.toLowerCase().includes(q))
  })
}

export function classCounts(query: string, list: StatusRow[] = STATUSES): Record<ClassFilter, number> {
  const counts: Record<ClassFilter, number> = { all: 0, '1xx': 0, '2xx': 0, '3xx': 0, '4xx': 0, '5xx': 0 }
  for (const s of filterStatuses(query, 'all', list)) {
    counts.all += 1
    counts[classOf(s.code)] += 1
  }
  return counts
}

/** Parses "#404" (or "404") into a known status code, otherwise null. */
export function parseStatusHash(hash: string, list: StatusRow[] = STATUSES): number | null {
  const m = /^#?(\d{3})$/.exec(hash.trim())
  if (!m) return null
  const code = Number(m[1])
  return list.some((s) => s.code === code) ? code : null
}

export function statusLine(s: Pick<StatusRow, 'code' | 'label'>): string {
  return `HTTP/1.1 ${s.code} ${s.label}`
}

export const CURL_HINT = 'curl -i https://api.example.com/resource'
export const CURL_CODE_HINT = "curl -s -o /dev/null -w '%{http_code}\\n' https://api.example.com/resource"

export function resultSummary(shown: number, total: number, query: string): string {
  const q = query.trim()
  if (shown === 0) return q ? `No status codes match “${q}”.` : 'No status codes in this class.'
  const noun = shown === 1 ? 'status code' : 'status codes'
  return shown === total && !q ? `Showing all ${total} ${noun}.` : `${shown} ${noun} shown of ${total}.`
}
