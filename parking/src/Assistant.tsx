import type { Passage, Reply } from './types'
import React, { useEffect, useRef, useState } from 'react'
import { Send, BookOpen, ExternalLink, Sparkles } from 'lucide-react'
import { api, Modal } from './ui'

const suggestions = [
  'How long is parking free?',
  'Can I cancel a booking?',
  'How far ahead can I book?',
  'Which bays are for bikes?',
]

function Source({ source, mode }: { source: Passage; mode: Reply['mode'] }) {
  return (
    <div className="source">
      {mode === 'model' && (
        <details>
          <summary>Show original passage</summary>
          <p>{source.text}</p>
        </details>
      )}
      <a href={'/api/policies/' + source.file} target="_blank" rel="noreferrer">
        <BookOpen size={15} />
        <span>
          {source.document} · {source.title}
        </span>
        <ExternalLink size={13} />
      </a>
    </div>
  )
}

export default function Assistant({ open, close }: { open: boolean; close: () => void }) {
  const [messages, setMessages] = useState<(Reply | { question: string })[]>([])
  const [draft, setDraft] = useState('')
  const [pending, setPending] = useState(false)
  const bottom = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (open) bottom.current?.scrollIntoView({ block: 'end' })
  }, [open, messages, pending])
  async function send(question: string) {
    if (pending || !question.trim()) return
    setMessages((list) => [...list, { question }])
    setDraft('')
    setPending(true)
    try {
      const result = await api<Reply>('assistant', { question })
      setMessages((list) => [...list, result])
    } catch {
      setMessages((list) => [...list, { answer: 'I couldn’t reach Parkside. Please try again.' }])
    } finally {
      setPending(false)
      input.current?.focus()
    }
  }
  if (!open) return null
  return (
    <Modal title="Policy assistant" onClose={close} variant="assistant">
      <div className="chat" aria-live="polite">
        <div className="spark">
          <Sparkles size={26} />
        </div>
        <h2>How can I help?</h2>
        <p>
          I can answer questions from Parkside’s booking and refund policies and show you the
          source.
        </p>
        <div className="suggestions">
          {suggestions.map((q) => (
            <button key={q} disabled={pending} onClick={() => send(q)}>
              {q}
            </button>
          ))}
        </div>
        {messages.map((m, i) =>
          'question' in m ? (
            <div className="question" key={i}>
              {m.question}
            </div>
          ) : (
            <div key={i} className="answer">
              {m.mode === 'fallback' && (
                <small>Model unavailable · Showing the policy passage</small>
              )}
              <p>{m.answer}</p>
              {m.source && <Source source={m.source} mode={m.mode} />}
            </div>
          ),
        )}
        {pending && <p>Checking the policies…</p>}
        <div ref={bottom} />
      </div>
      <form
        className="ask"
        onSubmit={(e) => {
          e.preventDefault()
          send(draft)
        }}
      >
        <input
          ref={input}
          placeholder="Ask about a policy…"
          aria-label="Policy question"
          maxLength={500}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <button className="primary" aria-label="Send question" disabled={!draft.trim() || pending}>
          <Send size={18} />
        </button>
      </form>
    </Modal>
  )
}
