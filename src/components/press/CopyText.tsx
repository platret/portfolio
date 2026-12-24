import { useEffect, useRef, useState } from 'react'
import { wordCount } from '../../content/press'
import { isMac } from '../../lib/ui'

type State = 'rest' | 'copied' | 'select'
// A finger has no keys to press: the browser shows its own Copy above a selection.
const touch = window.matchMedia('(pointer: coarse)').matches
const KEYS = touch ? 'Selected' : isMac ? 'Press ⌘C' : 'Press Ctrl C'
const WORDS: Record<State, string> = { rest: 'Copy', copied: 'Copied', select: KEYS }

/** A text to paste somewhere else, with the button that copies it. The button says what happened, in its own place.
 *  When the browser refuses the clipboard, the text is selected instead. */
export function CopyText({ title, app, text, large = false }: { title: string; app: string; text: string; large?: boolean }) {
  const [state, setState] = useState<State>('rest')
  const body = useRef<HTMLParagraphElement>(null)
  const timer = useRef(0)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  async function copy() {
    window.clearTimeout(timer.current)
    try {
      await navigator.clipboard.writeText(text)
      setState('copied')
    } catch {
      if (body.current) window.getSelection()?.selectAllChildren(body.current)
      setState('select')
    }
    timer.current = window.setTimeout(() => setState('rest'), 2400)
  }

  return (
    <div className="press-text">
      <div className="press-text__head">
        <h3 className="label">
          {title}
          <span className="press-quiet">, {wordCount(text)} words</span>
        </h3>
        <button type="button" onClick={copy} data-state={state} data-cursor="hover" className="press-copy">
          <span className="sr-only">
            Copy the {title.toLowerCase()} about {app}
          </span>
          {/* All three words lie in one place, so the button never changes its width. */}
          <span aria-hidden="true" className="press-copy__words">
            {(Object.keys(WORDS) as State[]).map((key) => (
              <span key={key} data-on={key === state}>
                {key === 'copied' && (
                  <svg viewBox="0 0 20 20" className="press-copy__check" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m4.5 10.5 3.75 3.75 7.25-8" />
                  </svg>
                )}
                {WORDS[key]}
              </span>
            ))}
          </span>
        </button>
        <span role="status" className="sr-only">
          {state === 'copied' ? `${title} copied` : state === 'select' ? `Not copied, but the text is selected.${touch ? '' : ` ${KEYS}`}` : ''}
        </span>
      </div>
      <p ref={body} className={large ? 'press-text__short' : 'press-text__long'}>
        {text}
      </p>
    </div>
  )
}
