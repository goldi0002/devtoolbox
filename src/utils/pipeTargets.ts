import { compress } from '../lib/share'
import { serializePipelineToHash } from './pipelineEngine'

/** Destinations offered by the "Pipe to..." menu. `path` is the in-app route (no hash). */
export interface PipeTarget {
  id: string
  label: string
  path: string
}

export const PIPE_TARGETS: ReadonlyArray<PipeTarget> = [
  { id: 'json-formatter', label: 'JSON Formatter', path: '/json-formatter' },
  { id: 'jwt', label: 'JWT Decoder', path: '/jwt' },
  { id: 'base64', label: 'Base64 Encoder', path: '/base64' },
  { id: 'sha256', label: 'SHA-256 Checksum', path: '/sha256' },
  { id: 'text-diff', label: 'Text Diff', path: '/text-diff' },
]

/** Location (path plus hash) that opens Pipeline Studio with `text` as its input. */
export function pipelineStudioLocation(text: string): string {
  const hash = serializePipelineToHash({
    input: text,
    steps: [{ id: 'step-1', operationId: 'json-prettify', enabled: true, options: { indent: 2, sortKeys: false } }],
  })
  return `/pipeline-studio#recipe=${hash}`
}

/** Location that opens a tool with `text` preloaded through the shared `#<compressed>` hash. */
export function pipeTargetLocation(target: PipeTarget, text: string): string {
  return `${target.path}#${compress(text)}`
}
