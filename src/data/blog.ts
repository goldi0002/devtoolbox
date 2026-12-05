export interface BlogToolCallout {
  toolName: string
  toolSlug: string
  description: string
  badgeText?: string
}

export interface BlogPost {
  slug: string
  title: string
  /** Shorter title for <title>/og:title when the headline is too long (the " — ToolBox4Devs" suffix is added). */
  seoTitle?: string
  excerpt: string
  /** Meta description (120-160 chars) when the excerpt does not fit. */
  seoDescription?: string
  date: string // ISO date (YYYY-MM-DD)
  readingTime: string
  tags: string[]
  author?: {
    name: string
    role: string
  }
  featuredTool?: BlogToolCallout
  relatedToolSlugs?: string[]
  /** Rendered with rich markdown support (headings, code blocks, callouts, lists, tables). */
  content: string
}

export const blogPosts: BlogPost[] = [
  {
    slug: 'mastering-large-csv-txt-streams',
    title: 'Handling 1GB+ Massive CSV and Data Files in Browser Memory Without UI Freezing',
    seoTitle: 'Open 1GB+ CSV Files in the Browser Without Freezing',
    seoDescription:
      'How Web Streams, byte-offset indexing, and slice pagination let a browser inspect 1GB+ CSV files with 100+ columns without freezing the UI.',
    excerpt:
      'Explore how modern Web Streams, chunked byte indexing, and dynamic slice pagination allow browsers to inspect 1GB+ files and 100+ columns with zero memory freezing.',
    date: '2026-08-24',
    readingTime: '6 min read',
    tags: ['Performance', 'Streams', 'Data', 'WebAPIs'],
    author: {
      name: 'ToolBox4Devs Architecture Team',
      role: 'Core Platform Engineering',
    },
    featuredTool: {
      toolName: 'Massive CSV & TXT File Viewer',
      toolSlug: 'csv-txt-viewer',
      description: 'Stream, inspect, filter, and paginate multi-gigabyte CSV and TXT files instantly in browser memory.',
      badgeText: 'Live Interactive Tool',
    },
    relatedToolSlugs: ['csv-txt-viewer', 'json-to-csv', 'csv-to-markdown'],
    content: `Parsing a 500MB or 1GB CSV file in a standard web application used to mean one thing: your browser tab froze, the operating system ran low on memory, and the tab crashed with an \`Out of Memory\` (OOM) error.

Here is how modern browser primitives and zero-copy byte streaming make it possible to open, filter, and paginate gigabyte-scale datasets in microseconds — right in browser memory without sending a single byte to an external server.

## The Bottleneck: The Monolithic String Anti-Pattern

The traditional approach to handling text files in JavaScript is calling \`FileReader.readAsText()\` or \`File.text()\`. When you do this on a 1GB CSV:

1. The browser allocates a single contiguous 1GB JavaScript UTF-16 string (which actually consumes ~2GB of RAM).
2. The parsing engine (like PapaParse or custom regex) splits the string by newline \`\\n\`, creating an array of millions of sub-strings.
3. Garbage collection freezes the main JavaScript UI thread, causing complete browser unresponsiveness.

> [!WARNING]
> Storing large datasets in unified arrays causes exponential garbage collection overhead. A 1GB CSV parsed into an object tree can easily consume over 4GB of heap memory.

## The Solution: Streaming Byte Indexing

Instead of reading the entire file into JavaScript memory, we leverage the **Web Streams API** (\`File.stream()\`) and **Typed Arrays** (\`Uint8Array\`).

Here is how the ToolBox4Devs engine processes gigabyte files smoothly:

1. **First-Pass Stream Scanner**: We read the raw byte stream in 64KB binary chunks using a \`ReadableStreamDefaultReader\`.
2. **Byte-Offset Table**: We count newlines (\`byte === 10\`) and track RFC 4180 quotation boundaries (\`byte === 34\`).
3. **Sparse Indexing**: For every page batch (e.g. 100 rows), we record only the **starting byte offset** in an integer array. An index for 1,000,000 rows takes less than 80KB of RAM!
4. **On-Demand Slicing**: When the user views Page 42, the browser issues \`file.slice(startByte, endByte)\`, reads only the specific ~16KB slice, and parses just those 100 rows on the fly.

\`\`\`typescript
// Stream-based byte indexer scanning raw binary chunks
const stream = file.stream();
const reader = stream.getReader();
const pageOffsets: number[] = [0];
let rowCount = 0;
let inQuotes = false;
let processedBytes = 0;

while (true) {
  const { done, value } = await reader.read();
  if (done) break;

  for (let i = 0; i < value.length; i++) {
    const byte = value[i];
    if (byte === 34) { // Double quote "
      inQuotes = !inQuotes;
    } else if (byte === 10 && !inQuotes) { // Newline \\n
      rowCount++;
      if (rowCount % 100 === 0) {
        pageOffsets.push(processedBytes + i + 1);
      }
    }
  }
  processedBytes += value.length;
}
\`\`\`

## Handling Ultra-Wide Datasets (100+ to 1,000+ Columns)

Massive log files, database dumps, and machine learning feature matrices often contain hundreds of columns. Rendering hundreds of DOM nodes per row creates severe layout reflow lag.

To solve this, we employ:
- **Virtual Column Windowing**: Quick preset selectors allow isolating specific column ranges (e.g., Columns 1–50 or custom ranges).
- **Sticky Index Pinning**: The row number (\`#\`) stays sticky on the left while horizontal scrolling smoothly pans across 100+ columns.
- **Dynamic Type Inference**: The first 30 rows are sampled to infer column types (\`number\`, \`date\`, \`boolean\`, \`text\`) for accurate client-side sorting.

## Key Takeaways

- **Zero Memory Bloat**: Keeping only byte offsets in memory keeps heap usage under 8MB even for 1GB+ files.
- **100% Privacy**: Proprietary customer logs and database dumps never leave your local machine.
- **Immediate Interactivity**: Page 1 loads in under 50ms while background stream indexing processes the remainder of the file.`,
  },
  {
    slug: 'why-client-side-tools-matter',
    title: 'Why Client-Side Developer Tools Matter: Security, Privacy & Speed in 2026',
    seoTitle: 'Why Client-Side Developer Tools Matter',
    excerpt:
      'Your JWTs, API keys, and code snippets should never leave your machine. Here is why browser-only tooling is the future of developer utilities.',
    date: '2026-08-18',
    readingTime: '5 min read',
    tags: ['Privacy', 'Security', 'Architecture', 'WebCrypto'],
    author: {
      name: 'ToolBox4Devs Security Team',
      role: 'Privacy & Security Research',
    },
    featuredTool: {
      toolName: 'SHA-256 & Cryptographic Hasher',
      toolSlug: 'sha256',
      description: 'Compute SHA-256, SHA-512, and SHA-1 hashes locally using hardware-accelerated Web Crypto API.',
      badgeText: 'Zero-Telemetry Tool',
    },
    relatedToolSlugs: ['sha256', 'hash-comparator', 'password-strength-analyzer', 'base64'],
    content: `Every developer keeps a graveyard of tabs open: one for formatting JSON, another for decoding a JWT, a third for generating a UUID or testing a regular expression. Each of those third-party websites represents a potential data leak.

When you paste production configuration files, private keys, database dumps, or authentication tokens into an online tool that relies on a backend API, your sensitive data transits across third-party networks, gets stored in server logs, and might be indexed by analytics or LLM training scrapers.

## The Hidden Risks of Server-Side Developer Utilities

Most generic online utilities process input by sending an HTTP POST request to a remote server. This introduces several critical security vulnerabilities:

1. **Unencrypted Logging**: Web servers, proxies, and load balancers routinely log request payloads in access and debug logs.
2. **Third-Party Telemetry**: Many tools embed session replays, tracking pixels, and advertising SDKs that intercept clipboard content.
3. **Data Residency & Compliance**: Pasting customer Personally Identifiable Information (PII) or HIPAA/GDPR-regulated data into external servers violates compliance mandates.
4. **Network Latency & Downtime**: If the remote server is experiencing latency, outages, or rate-limiting, your local workflow halts.

> [!SECURITY]
> Never paste production credentials, private RSA keys, or database connection strings into tools that make outbound network requests.

## What "100% Client-Side" Actually Means

A genuinely client-side developer tool executes exclusively within your browser's JavaScript V8/SpiderMonkey engine and WebAssembly runtime.

| Characteristic | Traditional Online Tool | ToolBox4Devs Client-Side |
| --- | --- | --- |
| Data Processing | Remote cloud server | Browser RAM / Web Workers |
| Network Calls | HTTP POST per transformation | 0 outbound network requests |
| Offline Support | Breaks without internet | Works 100% offline via PWA |
| Telemetry & Tracking | Ads, cookies, server logs | Zero analytics on user inputs |
| Execution Speed | 150ms – 2,000ms latency | Microseconds (0.1ms – 5ms) |

## Verifying Zero Telemetry in Your Browser

You do not have to take our word for it. You can verify that your data never leaves your device in seconds:

1. Open your browser's **Developer Tools** (\`F12\` or \`Cmd + Option + I\`).
2. Navigate to the **Network** tab.
3. Select **Fetch/XHR** filter.
4. Paste any sensitive payload into ToolBox4Devs (such as formatting a large JSON, decoding a JWT, or testing a password in the [password strength checker and crack time calculator](/password-strength-analyzer)).
5. Notice that **zero network requests** are dispatched.

\`\`\`typescript
// How ToolBox4Devs computes SHA-256 locally via hardware-accelerated Web Crypto API
async function computeSha256Locally(text: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(text);
  // Pure local hardware-accelerated crypto — zero network calls
  const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}
\`\`\`

## The Microsecond Performance Advantage

Local execution is not just a security imperative — it is significantly faster. By eliminating DNS resolution, TLS handshakes, TCP connection overhead, and server queuing, calculations complete in microseconds. Your local multicore CPU is orders of magnitude faster than a shared multi-tenant API.

## Summary

In 2026, modern browser APIs (Web Crypto API, Web Streams, Web Workers, IndexedDB, and Cache Storage) make server-side utility processing obsolete. ToolBox4Devs is committed to remaining 100% client-side, zero-tracking, and offline-first forever.`,
  },
  {
    slug: 'jwt-decoder-guide',
    title: 'A Practical Guide to Decoding and Verifying JWTs Safely',
    seoDescription:
      'JWTs carry identity claims in plain sight. Learn to inspect the header, payload, and signature without pasting a token into a third-party server.',
    excerpt:
      'JSON Web Tokens carry identity claims in plain sight. Learn how to inspect header, payload, and signature — without ever pasting a token into a third-party server.',
    date: '2026-08-10',
    readingTime: '6 min read',
    tags: ['JWT', 'Security', 'Auth', 'RFC7519'],
    author: {
      name: 'ToolBox4Devs Security Team',
      role: 'Auth & Identity Architecture',
    },
    featuredTool: {
      toolName: 'JWT Decoder & Inspector',
      toolSlug: 'jwt',
      description: 'Decode, inspect, and validate JSON Web Token headers, claims, and expiration timestamps offline.',
      badgeText: 'Client-Side Inspector',
    },
    relatedToolSlugs: ['jwt', 'jwt-encoder', 'base64', 'sha256'],
    content: `If you have ever squinted at a 500-character dot-separated base64url string trying to figure out why an API request returned \`401 Unauthorized\`, this guide is for you.

JSON Web Tokens (JWT, defined in **RFC 7519**) are the industry standard for stateless authentication and authorization. However, inspecting and debugging them safely requires understanding their internal structure and avoiding common security pitfalls.

## Anatomy of a JSON Web Token

A JWT consists of three distinct parts separated by periods (\`.\`):

\`\`\`
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTYiLCJuYW1lIjoiQWxpY2UiLCJpYXQiOjE3MTYyMzkwMDB9.4z9sK...
[------ HEADER (Base64Url) ------].[------ PAYLOAD (Base64Url) ------].[--- SIGNATURE ---]
\`\`\`

### 1. Header
The header specifies the token type and cryptographic algorithm used to generate the signature:
- \`alg\`: The cryptographic algorithm (e.g. \`HS256\` for HMAC-SHA256, \`RS256\` for RSA-SHA256, \`ES256\` for ECDSA).
- \`typ\`: Token type, typically \`"JWT"\`.
- \`kid\` (Optional): Key ID used to identify which public key signed the token in a JWKS key set.

### 2. Payload (Claims)
The payload contains the **claims** — statements about the entity (typically the user) and additional metadata:

- \`iss\` (Issuer): Identifies the authorization server that issued the token.
- \`sub\` (Subject): Unique identifier for the authenticated user.
- \`aud\` (Audience): Intended recipient(s) for the token.
- \`exp\` (Expiration Time): Unix epoch timestamp after which the token is invalid.
- \`nbf\` (Not Before): Unix epoch timestamp before which the token must not be accepted.
- \`iat\` (Issued At): When the token was created.
- \`jti\` (JWT ID): Unique identifier for the token (used to prevent replay attacks).

### 3. Signature
The signature is created by taking the encoded header, encoded payload, and signing them using the private key (RS256) or secret key (HS256).

> [!NOTE]
> The Header and Payload are **NOT encrypted** — they are merely Base64Url-encoded JSON. Anyone with access to the token can read all claims. Never store database passwords, credit card numbers, or private API keys in a JWT payload.

## Browser-Native Safe JWT Decoding

Decoding a JWT does not require sending it to an external server. You can decode it directly in your browser using standard JavaScript:

\`\`\`typescript
function parseJwtSafely(token: string) {
  const parts = token.trim().split('.');
  if (parts.length !== 3) {
    throw new Error('Invalid JWT format: Token must have 3 segments');
  }

  // Base64Url to standard Base64 conversion
  const base64UrlToBase64 = (str: string) => {
    let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
    while (base64.length % 4) base64 += '=';
    return base64;
  };

  const decodeSegment = (segment: string) => {
    const base64 = base64UrlToBase64(segment);
    const binary = atob(base64);
    const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
    const jsonStr = new TextDecoder('utf-8').decode(bytes);
    return JSON.parse(jsonStr);
  };

  const header = decodeSegment(parts[0]);
  const payload = decodeSegment(parts[1]);

  return { header, payload, rawSignature: parts[2] };
}
\`\`\`

## Common Vulnerabilities and Traps

1. **Algorithm Confusion (\`"alg": "none"\`)**: Early insecure implementations accepted tokens with \`"alg": "none"\` without validating signatures. Modern verifiers must explicitly enforce allowed algorithms.
2. **Public vs Symmetric Confusion (RS256 vs HS256)**: If a backend expects an RSA public key (RS256) but an attacker signs with HMAC (HS256) using the public key as the symmetric secret, vulnerable verifiers may pass the token.
3. **Clock Skew**: Token validation should account for a small clock drift allowance (typically 30–60 seconds) when comparing \`exp\` and \`nbf\`.
4. **Token Storage: \`localStorage\` vs \`httpOnly\` Cookies**: Storing access tokens in \`localStorage\` exposes them to Cross-Site Scripting (XSS). Sensitive access tokens should reside in \`httpOnly; Secure; SameSite=Strict\` cookies or short-lived memory state.

## Rule of Thumb

Decoding a JWT tells you what it **claims**. Verifying the cryptographic signature tells you whether to **trust it**. Always use client-side tools to inspect claims and server-side libraries to enforce signatures.`,
  },
  {
    slug: 'regex-testing-workflow',
    title: 'Building a Bulletproof Regex Testing Workflow and Avoiding ReDoS',
    seoTitle: 'Regex Testing Workflow and How to Avoid ReDoS',
    excerpt:
      'Regular expressions fail silently until they don\'t. A tight feedback loop with live match highlighting and ReDoS protection catches bugs before production.',
    date: '2026-07-29',
    readingTime: '5 min read',
    tags: ['Regex', 'Productivity', 'Security', 'Performance'],
    author: {
      name: 'ToolBox4Devs Engineering',
      role: 'Developer Productivity Team',
    },
    featuredTool: {
      toolName: 'Regex Tester & Debugger',
      toolSlug: 'regex',
      description: 'Test regular expressions in real-time with capture group extraction, syntax error detection, and match counters.',
      badgeText: 'Live Interactive Tool',
    },
    relatedToolSlugs: ['regex', 'slug-generator', 'case-converter', 'word-counter'],
    content: `A regular expression that passes three sample test strings can still catastrophic fail on the fourth. The solution is not mental regex computation — it is an instant feedback loop with comprehensive edge cases.

## The Power of Regular Expression Flags

The behavior of a regular expression changes drastically depending on its active flags. In JavaScript and modern regex engines:

- \`g\` (**Global**): Finds all matches across the entire text rather than stopping after the first match.
- \`i\` (**Ignore Case**): Treats uppercase and lowercase letters interchangeably (e.g. \`/abc/i\` matches \`ABC\`, \`Abc\`, and \`abc\`).
- \`m\` (**Multiline**): Changes \`^\` (start) and \`$\` (end) to match the beginning and end of each individual line instead of the entire string.
- \`s\` (**dotAll**): Allows the dot \`.\` to match newline characters (\`\\n\`, \`\\r\`), enabling multiline matching.
- \`u\` (**Unicode**): Enables full Unicode code point support and strict Unicode property escapes (\`\\p{Emoji}\`, \`\\p{Letter}\`).
- \`y\` (**Sticky**): Matches only starting from the index indicated by the \`lastIndex\` property.

## Guarding Against Catastrophic Backtracking (ReDoS)

**Regular Expression Denial of Service (ReDoS)** occurs when a pattern with nested quantifiers attempts to match an adversarial string. When the match fails, the engine tries every possible permutation, resulting in $O(2^n)$ exponential time complexity.

\`\`\`javascript
// ⚠️ DANGEROUS: Catastrophic Backtracking Pattern
const evilRegex = /^(a+)+$/;

// Testing this will freeze standard engines for seconds or minutes:
evilRegex.test('aaaaaaaaaaaaaaaaaaaaaaaaaaaaa!');
\`\`\`

### How to Fix Backtracking Vulnerabilities:
1. Avoid nested quantifiers like \`(a+)+\` or \`([a-zA-Z0-9]+)*\`.
2. Use atomic groupings or possessive quantifiers where available.
3. Keep tokens mutually exclusive so the engine has only one path forward.

## 5 Essential Production Regex Patterns

Here are five rigorously tested patterns for common developer tasks:

### 1. Semantic Versioning (SemVer 2.0.0)
\`\`\`regex
^v?(0|[1-9]\\d*)\\.(0|[1-9]\\d*)\\.(0|[1-9]\\d*)(?:-((?:0|[1-9]\\d*|\\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\\.(?:0|[1-9]\\d*|\\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\\+([0-9a-zA-Z-]+(?:\\.[0-9a-zA-Z-]+)*))?$
\`\`\`

### 2. UUID Version 4
\`\`\`regex
^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$
\`\`\`

### 3. ISO 8601 UTC Timestamp
\`\`\`regex
^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(?:\\.\\d+)?(?:Z|[+-]\\d{2}:\\d{2})$
\`\`\`

### 4. URL Slug
\`\`\`regex
^[a-z0-9]+(?:-[a-z0-9]+)*$
\`\`\`

### 5. Hexadecimal Color (3, 4, 6, or 8 digits)
\`\`\`regex
^#([0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$
\`\`\`

## Testing Best Practices

- Always test with both **positive cases** (valid inputs) and **negative edge cases** (leading/trailing whitespace, missing segments, malicious payloads).
- Test capture groups individually to ensure your application extracts the exact sub-strings needed without extraneous characters.`,
  },
  {
    slug: 'understanding-base64-vs-hex-encoding',
    title: 'Base64 vs Hex: Which Encoding Should You Use for Binary Data?',
    seoTitle: 'Base64 vs Hex: Which Encoding Should You Use?',
    excerpt:
      'Both encodings turn raw bytes into printable ASCII text, but they serve different purposes. Here is a technical comparison of overhead, charsets, and use cases.',
    date: '2026-07-15',
    readingTime: '5 min read',
    tags: ['Encoding', 'Fundamentals', 'Performance', 'Binary'],
    author: {
      name: 'ToolBox4Devs Architecture Team',
      role: 'Core Systems Engineering',
    },
    featuredTool: {
      toolName: 'Base64 & Hex Encoder/Decoder',
      toolSlug: 'base64',
      description: 'Convert between text, binary, Base64, and Hexadecimal representations instantly in browser memory.',
      badgeText: 'Instant Converter',
    },
    relatedToolSlugs: ['base64', 'hex-converter', 'color-converter', 'sha256'],
    content: `Base64 and hexadecimal (Base16) both solve the same fundamental problem: transmitting raw binary data across network protocols, databases, and formats that only safely handle printable ASCII text.

Choosing the right format depends on whether your priority is human readability, byte inspection, or payload size optimization.

## The Mathematical Difference

| Metric | Hexadecimal (Base16) | Base64 (RFC 4648) |
| --- | --- | --- |
| Bits per Character | 4 bits ($2^4 = 16$) | 6 bits ($2^6 = 64$) |
| Characters per Byte | Exactly 2 characters | ~1.33 characters (4 chars per 3 bytes) |
| Size Overhead | **+100%** (2x original size) | **+33.3%** (1.33x original size) |
| Character Set | \`0-9\`, \`a-f\` / \`A-F\` | \`A-Z\`, \`a-z\`, \`0-9\`, \`+\`, \`/\`, \`=\` |
| Case Sensitivity | Case-insensitive | **Case-sensitive** |
| URL-Safe Variant | Naturally URL-safe | Requires Base64Url (\`-\` and \`_\`) |

## When to Choose Hexadecimal

Hexadecimal represents each byte as exactly two characters (\`00\` to \`FF\`). This direct 1:1 byte mapping makes Hex ideal for:

1. **Cryptographic Hashes & Checksums**: SHA-256, MD5, and Git commit hashes are standardly formatted in hex because each byte is immediately inspectable.
2. **Memory Dumps & Low-Level Protocols**: Reading binary file headers (e.g. \`89 50 4E 47\` for PNG files or \`FF D8 FF\` for JPEG).
3. **MAC Addresses & UUIDs**: Hardware identifiers where byte grouping matters.
4. **Color Representations**: Web colors map red, green, blue, and alpha directly to two hex digits each (\`#FF5733\`).

## When to Choose Base64

Base64 packs 3 raw bytes (24 bits) into 4 printable ASCII characters. It saves significant bandwidth over Hex and is the standard for:

1. **Data URLs**: Embedding inline images, fonts, or SVGs in HTML and CSS (\`data:image/png;base64,...\`).
2. **Email Attachments (MIME)**: Standard transport for email binaries.
3. **JWT Segments**: Compact transmission of JSON claims in HTTP headers.
4. **API Payloads**: Embedding encrypted blobs, certificates, or serialized protobufs inside JSON strings.

## High-Performance Browser Conversion

You can convert between binary, hex, and base64 efficiently using modern Typed Arrays:

\`\`\`typescript
// Uint8Array to Hex string
function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}

// Uint8Array to Base64 string
function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}
\`\`\`

## Important: Neither Encoding Is Encryption!

This distinction is crucial: **Base64 and Hex provide zero confidentiality or security**. Anyone with access to the encoded string can reverse it to raw bytes in microseconds without a key. If data must remain secret, encrypt it using AES-GCM or RSA first, then encode the resulting ciphertext for transport.`,
  },
  {
    slug: 'pwa-offline-dev-environment',
    title: 'Turn Your Browser into an Offline Developer Powerhouse with PWAs',
    seoTitle: 'Build an Offline Developer Toolbox with PWAs',
    excerpt:
      'PWAs turn the browser into an installable, cache-first runtime. Here is how to set up a developer toolbox that survives airplane mode and network outages.',
    date: '2026-06-30',
    readingTime: '5 min read',
    tags: ['PWA', 'Offline', 'Tooling', 'ServiceWorker'],
    author: {
      name: 'ToolBox4Devs Platform Team',
      role: 'Offline & PWA Systems',
    },
    featuredTool: {
      toolName: 'Unix File Permissions Calculator',
      toolSlug: 'unix-permissions-calculator',
      description: 'Calculate chmod symbolic and octal permissions with full interactive bitmask toggles offline.',
      badgeText: 'Offline Ready',
    },
    relatedToolSlugs: ['unix-permissions-calculator', 'cron-parser', 'json-formatter', 'uuid'],
    content: `Airplane Wi-Fi fails at the worst moment — usually right when you need to decode a configuration file, debug a regex, or format a database query before landing. An offline-capable developer toolbox makes network connectivity optional.

## The Architecture of a Modern Developer PWA

A **Progressive Web App (PWA)** bridges the gap between web applications and native desktop software. It combines the instant discoverability of the web with the offline reliability of local programs.

### 1. Service Worker & Cache Storage
On your first visit to ToolBox4Devs, a lightweight Service Worker registers in the background and caches the static application shell, WebAssembly modules, and client-side tool scripts using the **Cache Storage API**.

### 2. Cache-First Execution Strategy
When you open ToolBox4Devs again, the Service Worker intercepts all asset requests and serves them directly from the local cache in single-digit milliseconds without making an outbound network trip.

\`\`\`
Browser Request ──► Service Worker ──► Local Cache Storage (0ms network)
                                     └──► Instant Offline Render
\`\`\`

## Installing ToolBox4Devs as a Standalone App

You can install ToolBox4Devs directly onto your operating system:

- **Google Chrome / Brave / Edge**: Click the **Install** icon in the address bar (or the Install button in our top navigation bar).
- **macOS Safari (macOS Sonoma+)**: Click **File** > **Add to Dock**.
- **Mobile (iOS Safari)**: Tap **Share** > **Add to Home Screen**.
- **Mobile (Android Chrome)**: Tap **Menu (⋮)** > **Install app**.

Once installed, ToolBox4Devs launches in its own dedicated window without browser address bars, tabs, or chrome, integrating into your OS application switcher (\`Cmd + Tab\` / \`Alt + Tab\`).

## The Zero-Sync Philosophy

Because all transformations run 100% in client-side memory, ToolBox4Devs requires **zero account creation, zero login screens, and zero cloud sync servers**.

Your preferences, custom themes, and tool states live safely in your browser's \`localStorage\`. When you disconnect from the internet, every single one of our 70+ developer utilities continues to operate at peak performance.`,
  },
  {
    slug: 'debug-jwt-safely-in-browser',
    title: 'How to Debug JWTs Safely in the Browser',
    excerpt:
      'Decode JWT headers and claims, check exp and aud, and verify HMAC signatures locally, without pasting bearer tokens into a third-party server.',
    date: '2026-12-03',
    readingTime: '5 min read',
    tags: ['JWT', 'Security', 'Auth', 'Debugging'],
    author: {
      name: 'ToolBox4Devs Security Team',
      role: 'Auth & Identity Architecture',
    },
    featuredTool: {
      toolName: 'JWT Decoder',
      toolSlug: 'jwt',
      description: 'Decode JWT headers and claims, see exp and iat as dates, and verify HMAC signatures in your browser.',
      badgeText: 'Client-Side Inspector',
    },
    relatedToolSlugs: ['jwt', 'jwt-encoder', 'base64', 'timestamp-converter', 'json-formatter'],
    content: `A \`401 Unauthorized\` at the end of a long login flow usually comes down to one of a handful of things inside the token: it expired, it was issued for a different audience, it is missing a scope, or the signature does not match the key the API expects. You can only find out which by looking inside the JWT. The question is where you look.

Pasting a production token into a random website is the same as pasting a password. A JWT is a **bearer token**: anyone who holds it can call your API as that user until it expires. This guide shows how to debug tokens without handing them to a third party.

## What a JWT Actually Contains

A JWT is three base64url-encoded parts joined by dots:

\`\`\`
header.payload.signature
\`\`\`

- **Header**: the signing algorithm (\`alg\`, such as \`HS256\` or \`RS256\`), the token type, and often a key id (\`kid\`).
- **Payload**: the claims, such as \`sub\` (user id), \`iss\` (issuer), \`aud\` (audience), \`exp\` (expiry), \`iat\` (issued at), and any custom claims like roles or scopes.
- **Signature**: a MAC or digital signature over \`header.payload\`.

The header and payload are **encoded, not encrypted**. Anyone can read them. That is why decoding is safe to do locally, and why you should never put secrets in claims.

> [!WARNING]
> Decoding a token tells you what it *claims*. It does not prove the claims are genuine. Only signature verification does that.

## Step 1: Decode Locally

Open the [JWT Decoder](/jwt) and paste the token. It splits the token into header, payload, and signature, formats the JSON, and shows \`exp\` and \`iat\` as readable dates. Expired tokens are highlighted, which answers the most common question in one glance. Decoding happens in your browser with JavaScript; nothing is sent to a server.

If a token looks malformed, decode the segments by hand with the [Base64 Encoder / Decoder](/base64). Remember that JWTs use the **URL-safe** alphabet (\`-\` and \`_\` instead of \`+\` and \`/\`) and drop the \`=\` padding, so a decoder that expects standard Base64 can fail on a perfectly valid token.

## Step 2: Check the Time Claims

Expiry bugs are rarely about the token itself and often about units or clocks:

- \`exp\`, \`iat\`, and \`nbf\` are **Unix seconds**, not milliseconds. Code that compares \`exp\` with \`Date.now()\` without dividing by 1000 treats every token as valid for another 50,000 years.
- Servers often allow a small clock skew (for example 30 to 60 seconds). A token rejected "just after" login may have an \`nbf\` slightly in the future because the issuing server's clock runs ahead.

Paste any of these values into the [Unix Timestamp Converter](/timestamp-converter) to see the UTC, ISO 8601, and local time side by side. It accepts both seconds and milliseconds, so unit mistakes stand out.

## Step 3: Compare Audience, Issuer, and Scopes

Many "invalid token" errors are perfectly valid tokens sent to the wrong place:

| Claim | Typical mistake |
|---|---|
| \`aud\` | Token issued for the SPA client id, sent to an API that expects its own identifier |
| \`iss\` | Staging issuer URL used against production, or a trailing slash mismatch |
| \`scope\` / \`scp\` | Missing scope because the login request never asked for it |
| \`kid\` | Key was rotated and the API cached an old key set |

If the payload is large, copy it into the [JSON Formatter](/json-formatter) to search and collapse nested claims.

## Step 4: Verify the Signature Where the Key Lives

For **HMAC** tokens (\`HS256\`, \`HS384\`, \`HS512\`) the same shared secret signs and verifies. The JWT Decoder has an optional secret field that verifies HMAC signatures with the browser's Web Crypto API, so a development secret never leaves your machine. To reproduce a failing case, the [JWT Encoder](/jwt-encoder) creates and signs test tokens with HS256, HS384, or HS512 so you can compare a known-good token with the broken one.

For **asymmetric** tokens (\`RS256\`, \`ES256\`), verification needs the issuer's public key, usually from a JWKS endpoint. Do that in your application or test suite with a maintained JWT library, and check that the library is pinned to the algorithms you expect.

> [!TIP]
> Never accept \`alg: none\`, and never let the token header choose the algorithm. Configure the expected algorithm on the server and reject everything else.

## Habits That Keep Tokens Safe

- **Use short-lived test tokens** from a development tenant when you can. A leaked staging token is a smaller problem than a leaked production one.
- **Do not paste tokens into chat, tickets, or screenshots.** If you need to share a claim, share the decoded payload with identifying values removed.
- **Clear the input when you are done**, especially on a shared machine.
- **Treat browser extensions with care.** A local tool is only as private as the browser it runs in.

## Key Takeaways

- A JWT payload is readable by anyone; decoding it locally is safe and fast.
- Most failures come from \`exp\` units, clock skew, or a wrong \`aud\`/\`iss\`, not from corrupted tokens.
- Verify HMAC signatures locally with a development secret; verify RSA and ECDSA signatures in code with the issuer's public key.
- Keep real tokens out of third-party servers. Client-side tools let you debug without that risk.`,
  },
  {
    slug: 'regex-for-log-parsing',
    title: 'Regex for Parsing Log Files: A Practical Guide',
    excerpt:
      'Build log-parsing regexes field by field with named groups, avoid greedy wildcards and catastrophic backtracking, and count matches in JavaScript.',
    date: '2026-11-26',
    readingTime: '5 min read',
    tags: ['Regex', 'Logs', 'Debugging', 'JavaScript'],
    author: {
      name: 'ToolBox4Devs Platform Team',
      role: 'Developer Tooling',
    },
    featuredTool: {
      toolName: 'Regex Tester',
      toolSlug: 'regex',
      description: 'Test JavaScript regular expressions live with match highlighting, capture groups, and flag toggles.',
      badgeText: 'Live Interactive Tool',
    },
    relatedToolSlugs: ['regex', 'regex-railroad-visualizer', 'line-sorter', 'word-frequency'],
    content: `Logs are semi-structured text: every line follows a pattern, until the one that does not. Regular expressions are the quickest way to pull timestamps, levels, request ids, and status codes out of that text, as long as you build the pattern against real lines and keep it from matching too much.

This guide walks through a practical workflow for writing log-parsing regexes in JavaScript syntax, testing them against real samples, and turning the matches into something you can count.

## Start From Real Lines, Not From Memory

Copy 20 to 50 real lines into the [Regex Tester](/regex), including the odd ones: multi-line stack traces, lines with missing fields, and lines from a different service. A pattern that only ever saw the happy path will fail quietly in production, because a non-matching line is simply skipped.

Here is a typical application log:

\`\`\`
2026-11-30T08:15:02.481Z ERROR [api] req=7f3a9c status=500 path=/v1/orders msg="db timeout"
2026-11-30T08:15:03.002Z INFO  [api] req=7f3a9d status=200 path=/v1/health msg="ok"
2026-11-30T08:15:04.913Z WARN  [worker] req=- status=- path=- msg="retrying job 42"
\`\`\`

## Build the Pattern Field by Field

Anchor the pattern and add one field at a time, checking the highlighted matches after each step:

\`\`\`
^(?<ts>\\d{4}-\\d{2}-\\d{2}T[\\d:.]+Z)\\s+(?<level>[A-Z]+)\\s+\\[(?<svc>[\\w-]+)\\]\\s+req=(?<req>\\S+)\\s+status=(?<status>\\d{3}|-)
\`\`\`

What each piece does:

- \`^\` anchors to the start of the line. Turn on the **multiline (\`m\`)** flag so \`^\` and \`$\` work per line instead of per input.
- \`(?<ts>...)\` is a **named capture group**. Names make the pattern self-documenting, and in JavaScript they appear on \`match.groups\`.
- \`\\s+\` absorbs the variable padding after \`INFO \` and \`WARN \`.
- \`\\S+\` for the request id accepts both real ids and the \`-\` placeholder.
- \`\\d{3}|-\` inside the group allows a missing status without breaking the whole match.

The tester highlights every match live and lists the captured groups separately, so you can see exactly which line lost which field. Turn on the **global (\`g\`)** flag to match every line instead of only the first.

## Avoid the Usual Traps

### Greedy wildcards

\`msg="(.*)"\` looks fine until a line contains two quoted values; \`.*\` runs to the **last** quote on the line. Prefer a negated class, \`msg="([^"]*)"\`, which stops at the first closing quote and is also faster.

### Unescaped metacharacters

Brackets, dots, and pipes in log text are regex syntax. \`[api]\` without escaping is a character class matching one of \`a\`, \`p\`, or \`i\`. Escape literals: \`\\[api\\]\`, \`\\.\`, \`\\|\`.

### Catastrophic backtracking

Nested quantifiers such as \`(\\w+\\s?)+$\` can take exponential time on a line that almost matches. On a large log file that freezes the process; on a server it is a denial-of-service risk (ReDoS). Keep quantified groups unambiguous, avoid \`(a+)+\` shapes, and test against a long line that does **not** match. If a pattern is hard to reason about, paste it into the [Regex Railroad Visualizer](/regex-railroad-visualizer), which draws it as a diagram with a token-by-token explanation. Loops inside loops are easy to spot there.

> [!WARNING]
> Never run user-supplied regular expressions on a server without a timeout or a linear-time engine. A single crafted pattern or input can pin a CPU core.

### Multi-line entries

Stack traces span several lines, and only the first line has a timestamp. Either match the header line and ignore continuation lines, or pre-process the log so that lines starting with whitespace are joined to the previous entry before you parse.

## Use the Matches in Code

Once the pattern works in the tester, the same JavaScript syntax works in Node.js or the browser:

\`\`\`javascript
const LINE = /^(?<ts>\\S+)\\s+(?<level>[A-Z]+)\\s+\\[(?<svc>[\\w-]+)\\].*?status=(?<status>\\d{3}|-)/;

const counts = {};
for (const line of text.split('\\n')) {
  const m = LINE.exec(line);
  if (!m) continue;
  const key = \`\${m.groups.level} \${m.groups.status}\`;
  counts[key] = (counts[key] ?? 0) + 1;
}
\`\`\`

Note that this version has no \`g\` flag: with \`g\`, \`exec\` remembers \`lastIndex\` between calls, which causes skipped matches when the same regex object is reused across lines.

## Quick Wins Without Writing Code

Not every question needs a script:

- To **deduplicate** repeated error messages, extract them and run them through the [Line Sorter](/line-sorter) with duplicate removal enabled.
- To see **which words dominate** a log excerpt (hosts, error codes, user agents), paste it into the [Word Frequency Counter](/word-frequency), which sorts terms by count and gives you copyable CSV.
- For a guided flow, the [server log cleaner recipe](/recipes/server-log-cleaner) chains extraction and deduplication steps.

## Key Takeaways

- Build patterns against real, messy samples, one field at a time.
- Anchor with \`^\`, use the \`m\` flag, and prefer named groups for readability.
- Replace \`.*\` with negated classes like \`[^"]*\`, and escape \`[\`, \`.\`, and \`|\`.
- Test a long non-matching line to catch catastrophic backtracking before it reaches production.
- Do all of this locally: logs often contain IPs, emails, and tokens that should not leave your machine.`,
  },
  {
    slug: 'csv-to-json-without-uploading',
    title: 'Convert CSV to JSON (and Back) Without Uploading Data',
    excerpt:
      'Convert CSV to JSON and back in your browser. Covers delimiters, quoted fields, nested keys, and the number parsing that silently strips leading zeros.',
    date: '2026-11-19',
    readingTime: '5 min read',
    tags: ['CSV', 'JSON', 'Data', 'Privacy'],
    author: {
      name: 'ToolBox4Devs Architecture Team',
      role: 'Core Platform Engineering',
    },
    featuredTool: {
      toolName: 'JSON to CSV / CSV to JSON Converter',
      toolSlug: 'json-to-csv',
      description: 'Convert between JSON and CSV with delimiter options, nested key flattening, and a table preview.',
      badgeText: 'Zero-Upload Tool',
    },
    relatedToolSlugs: ['json-to-csv', 'csv-validator', 'csv-to-markdown', 'json-formatter', 'csv-txt-viewer'],
    content: `Customer exports, CRM dumps, and billing reports tend to arrive as CSV, while the API or script that needs them expects JSON. The usual shortcut is an online converter, which means uploading a file full of names, emails, and order totals to a server you know nothing about. You do not need to: CSV and JSON conversion is plain string processing that a browser does in milliseconds.

This guide covers how the conversion works, the edge cases that corrupt data, and a private workflow for going both ways.

## How the Two Formats Map

CSV is a table: a header row followed by rows of values. JSON is a tree. The natural mapping is an **array of objects**, one object per row, with header names as keys:

\`\`\`
id,name,plan,active
1,Ada,pro,true
2,Linus,free,false
\`\`\`

\`\`\`json
[
  { "id": 1, "name": "Ada", "plan": "pro", "active": true },
  { "id": 2, "name": "Linus", "plan": "free", "active": false }
]
\`\`\`

Going the other way, the converter collects every key that appears in any object to build the header row, then writes one line per object.

## CSV to JSON Without Uploading

Open the [JSON to CSV / CSV to JSON Converter](/json-to-csv), switch to CSV to JSON, and paste your data. Everything runs in your browser tab, and you can download the result as a file when you are done.

Check these options before you trust the output:

- **Delimiter**: comma, semicolon, tab, or pipe. European spreadsheet exports often use semicolons because the comma is the decimal separator; the **Auto-Detect** button guesses the delimiter from the first line.
- **Auto-Parse Numbers** and **Auto-Parse Booleans**: turn \`42\` into a number and \`true\` into a boolean. Convenient, but see the pitfalls below.
- **Unflatten Dot-Notation**: rebuilds nested objects from column names like \`user.email\` and \`items[0].sku\`.

## JSON to CSV

Switch direction and paste a JSON array. With **Flatten Nested Objects** on, \`{"user": {"email": "a@b.co"}}\` becomes a \`user.email\` column, and array items get indexed columns such as \`items[0].sku\`. Use the **Table Preview** to check the columns before exporting. The **Quote All Fields** option wraps every value in quotes, which some strict importers prefer.

To drop a small table into a README or pull request description instead, the [CSV to Markdown Table](/csv-to-markdown) tool formats it as Markdown.

## Pitfalls That Silently Change Your Data

### Leading zeros and long ids

With number parsing on, a ZIP code like \`02134\` becomes \`2134\`, and an id like \`00042\` becomes \`42\`. Very long numeric ids (credit-card-length or 64-bit database keys) can lose precision, because JavaScript numbers are exact only up to 2^53. If a column is an identifier rather than a quantity, turn **Auto-Parse Numbers** off and keep it as a string.

### Quotes, commas, and line breaks inside values

RFC 4180 says a field containing the delimiter, a double quote, or a newline must be wrapped in double quotes, and inner quotes are doubled:

\`\`\`
id,comment
7,"She said ""ship it"", then left"
8,"Line one
Line two"
\`\`\`

The converter handles both directions: it escapes quotes when writing CSV, and it reads quoted fields that span several lines. Hand-rolled \`line.split(',')\` code does neither, and this is the most common cause of shifted columns.

### Ragged rows

A row with fewer cells than the header gets empty values for the missing columns; extra cells beyond the header are ignored. If row counts or column counts matter, validate first.

### Empty versus null

An empty cell stays an empty string, while the literal text \`null\` becomes JSON \`null\`. Decide which one your consumer expects and clean the source data if needed.

## Validate Before and After

For anything going into a database or a production API, validate the shape of the data rather than eyeballing it:

1. Run the CSV through the [CSV Validator](/csv-validator). Define rules for required columns, types (integer, email, UUID, date), regex patterns, allowed values, and uniqueness, and get row-level errors plus a clean-rows export.
2. Convert to JSON.
3. Open the result in the [JSON Formatter](/json-formatter) to check nesting and spot stray strings where you expected numbers.

For files too large to paste comfortably, inspect them first with the [Massive CSV & TXT File Viewer](/csv-txt-viewer), which pages through files of up to 1GB without loading everything into one string.

> [!TIP]
> Keep a small sample file with every edge case you have been bitten by: quoted commas, multi-line notes, leading zeros, empty cells. Run it through any new conversion step before the real export.

## Key Takeaways

- CSV and JSON conversion needs no server; doing it locally keeps personal data on your machine.
- Pick the right delimiter and decide deliberately whether numbers and booleans should be parsed.
- Identifiers with leading zeros or more than 15 digits should stay strings.
- Quoted fields, embedded newlines, and doubled quotes are where naive converters break.
- Validate the CSV before converting, and check the JSON after.`,
  },
  {
    slug: 'common-cron-expression-mistakes',
    title: 'Common Cron Expression Mistakes and How to Avoid Them',
    excerpt:
      'Seven cron mistakes that ship quietly: wildcard minutes, the day-of-month OR day-of-week rule, unescaped %, uneven steps, time zones, and Quartz syntax.',
    date: '2026-11-12',
    readingTime: '6 min read',
    tags: ['Cron', 'DevOps', 'Scheduling', 'Linux'],
    author: {
      name: 'ToolBox4Devs Platform Team',
      role: 'Infrastructure & Automation',
    },
    featuredTool: {
      toolName: 'Cron Expression Parser',
      toolSlug: 'cron-parser',
      description: 'Explain 5-field cron expressions in plain English and list the next five run times.',
      badgeText: 'Live Interactive Tool',
    },
    relatedToolSlugs: ['cron-parser', 'cron-generator', 'time-zone-converter', 'timestamp-converter'],
    content: `Cron syntax fits on one line, which makes it easy to write and easy to get wrong. A mistake rarely fails loudly: the job just runs sixty times instead of once, on the wrong day, or an hour late after a daylight saving change. Here are the mistakes that show up most often in real crontabs, CI schedules, and Kubernetes CronJobs, and how to catch them before they ship.

## A Quick Refresher

A standard cron expression has five fields:

\`\`\`
┌──────── minute        (0-59)
│ ┌────── hour          (0-23)
│ │ ┌──── day of month  (1-31)
│ │ │ ┌── month         (1-12 or JAN-DEC)
│ │ │ │ ┌ day of week   (0-7 or SUN-SAT; 0 and 7 are both Sunday)
│ │ │ │ │
0 9 * * 1-5
\`\`\`

That example runs at 09:00 Monday to Friday. Paste any expression into the [Cron Expression Parser](/cron-parser) to get a plain-English description and the next five run times; if you prefer building one from controls and presets, use the [Cron Expression Generator](/cron-generator).

## Mistake 1: A Wildcard in the Minute Field

\`\`\`
* 9 * * *     # every minute from 09:00 to 09:59 (60 runs)
0 9 * * *     # once, at 09:00
\`\`\`

Leaving the minute as \`*\` is the most common cron bug. The schedule looks like "at 9" but fires every minute of that hour. Always set the minute explicitly.

## Mistake 2: Expecting Day-of-Month AND Day-of-Week

\`\`\`
0 9 13 * 5
\`\`\`

This looks like "09:00 on Friday the 13th". It is not. In standard cron, when **both** day-of-month and day-of-week are restricted, the job runs when **either** matches: every 13th of the month *and* every Friday.

This site's Cron Parser follows that same standard rule, so the next-run list will show the extra Fridays. If you really need "Friday the 13th", schedule on one field and check the other in the command:

\`\`\`
0 9 13 * * [ "$(date +\\%u)" = 5 ] && /usr/local/bin/report
\`\`\`

When only one of the two fields is restricted (the other is \`*\`), only the restricted one applies, which is what most people expect.

## Mistake 3: Forgetting That \`%\` Is Special in Crontab

Notice the backslash in \`date +\\%u\` above. In a crontab file, an unescaped \`%\` in the command is turned into a newline, and everything after it is passed to the command as standard input. \`date +%Y-%m-%d\` silently breaks; write \`date +\\%Y-\\%m-\\%d\`, or move the logic into a script.

## Mistake 4: Step Values That Do Not Divide Evenly

\`*/n\` means "every value from the start of the range that is a multiple of n", and it resets at the end of the range:

\`\`\`
*/7 * * * *   # minutes 0,7,14,...,56, then 0 again: a 4-minute gap each hour
0 */5 * * *   # hours 0,5,10,15,20, then 0: a 4-hour gap overnight
\`\`\`

If the interval must be exact, pick a step that divides 60 (or 24), or let the job decide at runtime whether enough time has passed. Check the next-run list in the parser; the gap is obvious there.

## Mistake 5: Assuming Your Time Zone

Cron evaluates the expression in **its own** time zone, which is often not yours:

- A system crontab uses the server's time zone, frequently UTC in containers and cloud VMs.
- GitHub Actions \`schedule\` triggers always use UTC.
- Kubernetes CronJobs use the controller's time zone unless you set the \`timeZone\` field.

Convert the intended local time with the [Time Zone Converter](/time-zone-converter) before writing the hour field, and write the zone in a comment next to the schedule. If you are comparing logged run times, the [Unix Timestamp Converter](/timestamp-converter) shows UTC and local time side by side.

> [!WARNING]
> Jobs scheduled in local time between roughly 01:00 and 03:00 can be skipped or run twice when daylight saving time starts or ends. Schedule critical jobs in UTC, or outside that window.

## Mistake 6: Copying Quartz or Spring Syntax

Quartz, Spring, and some cloud schedulers use **six or seven fields**, starting with seconds, and number the days of the week differently (Quartz uses 1-7 with 1 as Sunday). An expression like \`0 0 9 ? * MON-FRI\` is valid Quartz but not a standard crontab line. This site's Cron Parser expects the standard five fields (or a macro such as \`@daily\`) and reports an error for six-field input. It accepts \`?\` and treats it like \`*\`.

## Mistake 7: Relying on \`L\`, \`W\`, or \`#\`

"Last day of the month" (\`L\`), "nearest weekday" (\`W\`), and "third Monday" (\`1#3\`) are extensions, not standard cron. Vixie cron and most Linux distributions do not support them, and neither does this site's Cron Parser, which rejects them with an explanation. Portable alternatives:

\`\`\`
# last day of the month (GNU date)
0 23 28-31 * * [ "$(date -d tomorrow +\\%d)" = "01" ] && /usr/local/bin/close-books

# first Monday of the month: day 1-7, then check the weekday
0 9 1-7 * * [ "$(date +\\%u)" = 1 ] && /usr/local/bin/standup
\`\`\`

Note that the second example puts the weekday check in the command rather than writing \`0 9 1-7 * 1\`, because of the OR rule from mistake 2.

## A Pre-Flight Checklist

1. Is the minute field a number, not \`*\`?
2. Are both day fields restricted? If so, is OR really what you want?
3. Does every \`%\` in the command have a backslash?
4. Does each step value divide its range evenly?
5. Which time zone evaluates the schedule, and does it observe daylight saving time?
6. Is it five fields, with no \`L\`, \`W\`, or \`#\`?
7. Do the next five runs in the parser match your intent?

## Key Takeaways

- Set the minute explicitly; \`*\` there means every minute.
- Restricting both day fields gives OR, not AND.
- Escape \`%\` in crontab commands.
- Know the scheduler's time zone and avoid the daylight saving window for critical jobs.
- Stick to the five standard fields and check the computed run times before deploying.`,
  },
  {
    slug: 'how-long-should-a-password-be',
    title: 'How Long Should a Password Be in 2026? Length, Entropy and Passphrases',
    seoTitle: 'How Long Should a Password Be in 2026?',
    seoDescription:
      'How many characters a strong password needs: NIST SP 800-63B guidance, entropy math, random passwords versus passphrases, and what to use for each account.',
    excerpt:
      'Use 12 to 16 random characters for most accounts and more for the important ones. Here is the evidence, the entropy math, and when a passphrase is the better choice.',
    date: '2026-12-05',
    readingTime: '6 min read',
    tags: ['Security', 'Passwords', 'Entropy', 'Passphrases'],
    author: {
      name: 'ToolBox4Devs Security Team',
      role: 'Application Security',
    },
    featuredTool: {
      toolName: 'Password Generator',
      toolSlug: 'password-generator',
      description: 'Generate strong random passwords in your browser with the Web Crypto API. Nothing is sent or stored.',
      badgeText: 'Live Interactive Tool',
    },
    relatedToolSlugs: ['password-generator', 'password-strength-analyzer', 'bcrypt-generator'],
    content: `For most accounts, a password should be at least 12 to 16 random characters, and 20 or more for the accounts that protect everything else: your email, your bank and your password manager. The more useful question is how the password is made. A short password chosen by a person is weak at any length that is easy to remember, while a long random one is strong whether or not it contains a symbol. This guide explains why, with the math.

## The Short Answer

| Account type | Suggested minimum | Notes |
|---|---|---|
| Everyday sites and apps | 14 to 16 random characters | Unique per site, stored in a password manager |
| Email, banking, cloud and developer accounts | 20 or more random characters | Add two-factor authentication |
| Password manager master password | Passphrase of 6 or more random words | The one secret you must remember |
| Wi-Fi and shared secrets | 20 or more random characters | Rotate when someone leaves |

These are practical recommendations, not a standard. What follows explains where they come from.

## What the Official Guidance Says

NIST SP 800-63B is the US guidance on authentication and password handling, and many security teams follow it. Its direction is clear:

- Allow long passwords: verifiers should accept at least 64 characters.
- Screen new passwords against lists of known-breached and commonly used passwords.
- Do not force composition rules such as "must contain one symbol and one capital".
- Do not force periodic password changes; require a change when there is evidence of compromise.

The reasoning is practical. Composition rules push people toward predictable patterns like \`Password1!\`, and forced rotation pushes them toward small variations of the last password. Length and screening address the real risks, which are guessing and reuse.

## Entropy in Plain Language

Entropy measures how many guesses an attacker would need, in bits. Each additional bit doubles the number of possibilities. For a password where every character is chosen at random, the formula is:

\`\`\`
entropy (bits) = length x log2(pool size)
\`\`\`

The pool is the number of different characters each position could be. Lowercase letters alone give a pool of 26, letters and digits give 62, and the 94 printable ASCII characters give 94.

Worked example: 16 random characters from 94 symbols give 16 x log2(94) = 16 x 6.55, which is about 105 bits. That means roughly 2^105 equally likely passwords. Compare a few cases:

| Password | Pool | Approx. entropy |
|---|---|---|
| 8 random characters, letters and digits | 62 | 48 bits |
| 12 random characters, letters and digits | 62 | 71 bits |
| 16 random characters, letters and digits | 62 | 95 bits |
| 16 random characters, all printable ASCII | 94 | 105 bits |
| 20 random characters, all printable ASCII | 94 | 131 bits |

Two lessons stand out. First, length beats variety: going from 12 to 16 letters and digits adds 24 bits, while switching a 12-character password from letters and digits to full ASCII adds only about 7. Second, the formula only holds when characters are random. A human-chosen 16-character password, such as a favourite phrase with a few substitutions, has far less entropy than the formula suggests because attackers guess patterns, not every combination.

## Online and Offline Attacks

How much entropy is enough depends on how a password is attacked. An online attack tries guesses against a login form, and sites can slow it with rate limits and lockouts. An offline attack happens after a breach: the attacker holds the stored hashes and can guess as fast as their hardware allows, with no lockout. How slow the hash is matters a lot, which is why developers should store passwords with a slow, salted algorithm such as bcrypt rather than a fast hash. You can see the cost factor in action in the [Bcrypt Generator](/bcrypt-generator).

Because you cannot know how well a site stores its hashes, plan for the worst case: a long random password gives you a margin that does not depend on the site's quality. Uniqueness covers the other risk. If a site is breached and your password is reused, attackers try it on your other accounts, which is called credential stuffing.

## Passphrases: Strong and Memorable

A passphrase is several words strung together. If the words are chosen at random from a list, the entropy is easy to compute: each word from a list of 7,776 words (the size used by the common dice-based method) adds log2(7776), about 12.9 bits.

| Words | Approx. entropy |
|---|---|
| 4 | 52 bits |
| 5 | 65 bits |
| 6 | 78 bits |
| 7 | 91 bits |

So a 6-word random passphrase is comparable to a 12-character letters-and-digits password in strength, but much easier to type and remember. That makes passphrases a good fit for the few secrets you cannot store, like your password manager master password or a disk encryption passphrase.

The word "random" is doing all the work. Words picked by dice or by software are strong. A phrase you invent, a song lyric, a quote or a sentence about your life is not, because attackers use dictionaries of phrases and common word combinations.

## Random Password or Passphrase?

- Use a **random character password** wherever a password manager fills it in. It packs the most entropy into the fewest characters and you never type it.
- Use a **random-word passphrase** for secrets you must remember or type on a device without your manager.
- Never use a memorable pattern for either.

## A Practical Setup

1. Install a reputable password manager and protect it with a long random passphrase and two-factor authentication.
2. For each account, generate a unique password of 16 or more characters. The [Password Generator](/password-generator) runs in your browser with the Web Crypto API, so the password is never sent or stored by the page; copy it straight into your manager.
3. If a site caps the length or rejects symbols, switch off those character types and use the maximum length allowed.
4. Check an existing password with the [Password Strength Analyzer](/password-strength-analyzer) to see its entropy and estimated crack time, then replace anything weak or reused.
5. Turn on two-factor authentication wherever it is offered, preferably with an authenticator app or a hardware key.
6. Change a password when there is a reason: a breach notice, a shared device, or a lost phone. Not on a calendar.

## Common Mistakes

- **Reusing a password** across sites, even a strong one.
- **Short but complex** passwords. Eight characters with symbols is weaker than sixteen plain random characters.
- **Predictable substitutions** such as \`a\` to \`@\` or \`o\` to \`0\`. Cracking tools try them first.
- **Personal details** like names, birthdays and pet names, which are easy to find.
- **Sending passwords** in chat or email instead of using a manager's sharing feature.

## Key Takeaways

- Use 12 to 16 random characters at minimum, and 20 or more for important accounts.
- Entropy equals length times log2 of the pool size, and it only counts when characters are random.
- Length matters more than character variety; unique matters as much as long.
- A passphrase of 5 to 6 random words is strong and memorable.
- Let a password manager remember everything except one strong master passphrase, and add two-factor authentication.`,
  },
]

export function getPostBySlug(slug: string): BlogPost | undefined {
  const normalized = slug.trim().toLowerCase().replace(/^\/+|\/+$/g, '')
  return blogPosts.find(p => p.slug === normalized)
}

/** Newest first. */
export function getSortedPosts(): BlogPost[] {
  return [...blogPosts].sort((a, b) => b.date.localeCompare(a.date))
}

export const blogSlugs = blogPosts.map(p => p.slug)
