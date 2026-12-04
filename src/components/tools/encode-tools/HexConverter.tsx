import React, { useMemo, useState } from 'react'
import ToolLayout from '../../ToolLayout'
import CodeBlock from '../../CodeBlock'
import ErrorBanner from '../../ui/ErrorBanner'
import { convertHex, type HexMode } from '../../../utils/hexConverter'

export default function HexConverter() {
  const [input, setInput] = useState('')
  const [mode, setMode] = useState<HexMode>('text-to-hex')

  // Derived from input + direction, so output and error never go stale.
  const { output, error } = useMemo(() => convertHex(input, mode), [input, mode])

  return (
    <ToolLayout
      title="Hex Converter"
      description="Convert text to hexadecimal and hexadecimal back to text"
      tag="encode"
    >
      <div className="space-y-4">
        <div className="flex gap-2 items-center">
          <button onClick={() => setMode('text-to-hex')} className={`btn-${mode === 'text-to-hex' ? 'primary' : 'ghost'}`}>Text to Hex</button>
          <button onClick={() => setMode('hex-to-text')} className={`btn-${mode === 'hex-to-text' ? 'primary' : 'ghost'}`}>Hex to Text</button>
          <button onClick={() => setInput('')} className="btn-ghost ml-auto">Clear</button>
        </div>

        <div>
          <label className="block text-xs text-dim mb-1.5">{mode === 'text-to-hex' ? 'Text Input' : 'Hex Input'}</label>
          <CodeBlock
            code={input}
            language="text"
            label="Input"
            maxHeight="300px"
            minHeight="150px"
            isForInput={true}
            readOnly={false}
            onChange={setInput}
          />
        </div>

        <ErrorBanner message={error} />

        {output && (
          <div>
            <label className="block text-xs text-dim mb-1.5">{mode === 'text-to-hex' ? 'Hex Output' : 'Text Output'}</label>
            <CodeBlock
              code={output}
              language="text"
              label="Output"
              maxHeight="300px"
              minHeight="150px"
            />
          </div>
        )}
      </div>
    </ToolLayout>
  )
}
