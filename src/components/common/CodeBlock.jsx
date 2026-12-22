import React, { useState } from 'react'
import { Check, Copy, Terminal } from 'lucide-react'

const PY_KEYWORDS = new Set([
  'def', 'return', 'for', 'in', 'while', 'if', 'elif', 'else', 'and', 'or', 'not',
  'print', 'range', 'len', 'enumerate', 'list', 'int', 'str', 'type', 'True', 'False', 'None',
])

function highlightPythonLine(line) {
  const commentIdx = line.indexOf('#')
  const codePart = commentIdx >= 0 ? line.slice(0, commentIdx) : line
  const commentPart = commentIdx >= 0 ? line.slice(commentIdx) : ''

  // Tokenize strings, numbers, identifiers, punctuation
  const regex = /(f?"[^"]*"|'[^']*'|\b\d+\b|\b[A-Za-z_]\w*\b)/g
  const elements = []
  let lastIndex = 0
  let match

  while ((match = regex.exec(codePart)) !== null) {
    if (match.index > lastIndex) {
      elements.push(
        <span key={`p-${lastIndex}`} className="text-slate-200">
          {codePart.slice(lastIndex, match.index)}
        </span>
      )
    }
    const token = match[0]
    if (token.startsWith('"') || token.startsWith("'") || token.startsWith('f"')) {
      elements.push(
        <span key={`s-${match.index}`} className="text-emerald-300">
          {token}
        </span>
      )
    } else if (/^\d+$/.test(token)) {
      elements.push(
        <span key={`n-${match.index}`} className="text-amber-300">
          {token}
        </span>
      )
    } else if (PY_KEYWORDS.has(token)) {
      elements.push(
        <span key={`k-${match.index}`} className="text-indigo-300 font-medium">
          {token}
        </span>
      )
    } else {
      elements.push(
        <span key={`i-${match.index}`} className="text-sky-100">
          {token}
        </span>
      )
    }
    lastIndex = regex.lastIndex
  }

  if (lastIndex < codePart.length) {
    elements.push(
      <span key={`end-${lastIndex}`} className="text-slate-200">
        {codePart.slice(lastIndex)}
      </span>
    )
  }

  if (commentPart) {
    elements.push(
      <span key="comment" className="text-slate-400 italic">
        {commentPart}
      </span>
    )
  }

  return elements.length ? elements : '\u00A0'
}

export function CodeBlock({ code, language = 'python', compact = false }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  const lines = code.split('\n')

  return (
    <div className={`rounded-xl overflow-hidden border border-[#1E2B5C] bg-[#0D1535] ${compact ? 'mt-2' : 'mt-3'}`}>
      <div className="flex items-center justify-between px-3.5 py-2 bg-[#14204A] border-b border-white/10">
        <div className="flex items-center gap-2 text-[11px] font-medium text-indigo-200 uppercase tracking-wider">
          <Terminal className="w-3.5 h-3.5 text-[#7A8CF5]" />
          <span>{language}</span>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-300 hover:text-white transition-colors px-2 py-0.5 rounded-md hover:bg-white/10"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="p-3.5 overflow-x-auto text-[12.5px] leading-relaxed font-mono">
        <code>
          {lines.map((line, idx) => (
            <div key={idx} className="table-row">
              <span className="table-cell pr-3.5 select-none text-right text-slate-500 text-[11px] w-6">
                {idx + 1}
              </span>
              <span className="table-cell">{highlightPythonLine(line)}</span>
            </div>
          ))}
        </code>
      </pre>
    </div>
  )
}
