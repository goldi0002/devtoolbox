import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { PIPE_TARGETS, pipeTargetLocation, pipelineStudioLocation } from '../utils/pipeTargets'
import { decompress } from '../lib/share'
import PipeToMenu from '../components/ui/PipeToMenu'

describe('pipe targets', () => {
  it('round-trips the text through the shared hash', () => {
    const text = 'SGVsbG8sIFdvcmxkIQ=='
    const json = PIPE_TARGETS.find((t) => t.id === 'json-formatter')!
    const location = pipeTargetLocation(json, text)
    expect(location.startsWith('/json-formatter#')).toBe(true)
    expect(decompress<string>(location.split('#')[1])).toBe(text)
  })

  it('opens Pipeline Studio with a recipe hash', () => {
    expect(pipelineStudioLocation('x')).toMatch(/^\/pipeline-studio#recipe=.+/)
  })
})

describe('PipeToMenu markup', () => {
  const render = (props: { text: string; exclude?: string[] }) =>
    renderToStaticMarkup(createElement(MemoryRouter, null, createElement(PipeToMenu, props)))

  it('renders a collapsed, labelled trigger', () => {
    const html = render({ text: 'abc' })
    expect(html).toContain('Pipe to...')
    expect(html).toContain('aria-expanded="false"')
    expect(html).not.toContain('Pipeline Studio')
  })
})
