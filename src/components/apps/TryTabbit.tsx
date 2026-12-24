import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import type { TryLine } from '../../content/apps'
import { useIsTouch } from '../../hooks/useIsTouch'
import './try-tabbit.css'

type Props = {
  /** The half-written sentences and the words that finish them, in the order they come. */
  lines: TryLine[]
  /** Where the app can be downloaded: offered after the last sentence. */
  download?: string
  /** Phones: the line is not a field, so no keyboard comes up. The key caps do the work. */
  tap?: boolean
  className?: string
}

type Cap = 'word' | 'all'

/** How long a finished sentence stands before the next one takes its place. */
const HOLD = 1100
/** How long a key cap stays down when it was clicked or tapped. */
const PRESS = 130

/** The next word with the space after it, as Tab takes it. */
const nextWord = (ghost: string) => ghost.match(/^\s*\S+\s*/)?.[0] ?? ghost

/**
 * Tabbit's one idea, to try on the page: a line of type that is a real text field, with the next words
 * in grey. Tab takes a word, the backtick all of them, Escape sends them away, and typing something
 * else makes them step aside. The suggestions are written by hand in src/content/apps.ts.
 *
 * Tab is only caught while the field has the focus and grey words are waiting or about to come: in the
 * pause after a sentence it brings the next one at once. After Escape, after the last sentence, with
 * Shift, and everywhere else it moves on as always. Nothing here takes the focus by itself.
 *
 * The field's own letters are see-through: the layer under it (.try__ink) draws them together with
 * the grey words and the caret, and both break their lines at the same places.
 */
export default function TryTabbit({ lines, download, tap = false, className = '' }: Props): ReactNode {
  // A tablet, or a phone on its side: the wide layout, but no Tab key to press.
  const touch = useIsTouch()
  const [at, setAt] = useState(0)
  const [text, setText] = useState(lines[0].typed)
  /** Where the words that were just taken begin; they turn from grey to full. */
  const [taken, setTaken] = useState<number | null>(null)
  const [dismissed, setDismissed] = useState(false)
  const [composing, setComposing] = useState(false)
  const [focused, setFocused] = useState(false)
  const [caretAtEnd, setCaretAtEnd] = useState(true)
  const [down, setDown] = useState<Cap | null>(null)
  /** What a screen reader hears after each step. Empty until something was pressed. */
  const [said, setSaid] = useState('')

  const field = useRef<HTMLTextAreaElement>(null)
  const wordCap = useRef<HTMLButtonElement>(null)
  /** The field was just entered: a click then leaves the caret at the end, where the grey words are. */
  const entered = useRef(false)
  /** Tab is held down since it took a word: its repeats must not run on through the page. */
  const held = useRef(false)
  const byMouse = useRef(false)
  const lift = useRef(0)

  const line = lines[at]
  const full = line.typed + line.ghost
  const done = text === full
  const finished = done && at === lines.length - 1
  const ghost = !dismissed && !composing && full.startsWith(text) ? full.slice(text.length) : ''
  /** A finished sentence stands for a moment before the next one comes. */
  const pausing = done && !finished && !dismissed
  /** Nothing is waiting and nothing will come by itself. */
  const resting = !composing && !ghost && !pausing

  const advance = useCallback(() => {
    const next = lines[at + 1]
    setAt(at + 1)
    setText(next.typed)
    setTaken(null)
    setSaid(`${next.typed.trim()}. Suggestion: ${next.ghost}`)
  }, [at, lines])

  useEffect(() => () => window.clearTimeout(lift.current), [])

  // The next sentence follows by itself, except after the last one and after Escape.
  useEffect(() => {
    if (!pausing) return
    const timer = window.setTimeout(advance, HOLD)
    return () => window.clearTimeout(timer)
  }, [pausing, advance])

  // Words that were not typed leave the caret behind; it belongs after them.
  useLayoutEffect(() => {
    const el = field.current
    if (!el || document.activeElement !== el || el.selectionStart === text.length) return
    if (taken !== null || text === line.typed) {
      el.setSelectionRange(text.length, text.length)
      setCaretAtEnd(true)
    }
  }, [text, taken, line])

  function take(cap: Cap) {
    if (!ghost) return
    const words = cap === 'all' ? ghost : nextWord(ghost)
    const rest = ghost.slice(words.length)
    setTaken(text.length)
    setText(text + words)
    setSaid(rest ? `${words.trim()}. Suggestion: ${rest}` : `${words.trim()} The sentence is complete.`)
  }

  /** The cap goes down and comes up by itself. A key that is held keeps it down (see onKeyDown). */
  function press(cap: Cap) {
    window.clearTimeout(lift.current)
    setDown(cap)
    lift.current = window.setTimeout(() => setDown(null), PRESS)
  }

  function again() {
    const to = finished ? 0 : at
    setAt(to)
    setText(lines[to].typed)
    setTaken(null)
    setDismissed(false)
    setSaid(`${lines[to].typed.trim()}. Suggestion: ${lines[to].ghost}`)
    // This button goes away with the click, so the focus goes to what it brought back.
    if (tap || touch) wordCap.current?.focus({ preventScroll: true })
    else field.current?.focus({ preventScroll: true })
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Enter') return event.preventDefault()
    if (event.ctrlKey || event.metaKey || event.altKey) return
    if (event.key === 'Tab' && !event.shiftKey) {
      // Held down since before the field had the focus, it is on its way through the page.
      if (event.repeat && !held.current) return
      if (event.repeat && !ghost) return event.preventDefault()
      if (!ghost && !pausing) return
      event.preventDefault()
      held.current = true
      window.clearTimeout(lift.current)
      setDown('word')
      if (ghost) take('word')
      else advance()
    } else if (event.key === '`' && (ghost || done)) {
      // Held down it counts once, and behind a finished sentence it is not a letter.
      event.preventDefault()
      if (event.repeat || (!ghost && !pausing)) return
      window.clearTimeout(lift.current)
      setDown('all')
      if (ghost) take('all')
      else advance()
    } else if (event.key === 'Escape' && (ghost || pausing)) {
      event.preventDefault()
      setDismissed(true)
      setSaid(ghost ? 'Suggestion dismissed. Tab moves on.' : 'Stopped. Tab moves on.')
    }
  }

  function release() {
    held.current = false
    window.clearTimeout(lift.current)
    setDown(null)
  }

  function type(value: string) {
    setText(value.replace(/\s*\n\s*/g, ' '))
    setTaken(null)
    setDismissed(false)
  }

  /** On a Swiss or German keyboard the backtick waits for a second key, so it arrives as composed text. */
  function onCompositionEnd(value: string) {
    setComposing(false)
    const before = value.replace(/`+$/, '')
    if (before === value || dismissed || !full.startsWith(before)) return
    if (before === full) {
      setText(full)
      if (at === lines.length - 1) return
      press('all')
      return advance()
    }
    press('all')
    setTaken(before.length)
    setText(full)
    setSaid(`${full.slice(before.length).trim()} The sentence is complete.`)
  }

  const cap = (which: Cap) => ({
    type: 'button' as const,
    className: 'try__cap',
    'data-cursor': 'hover',
    'data-down': down === which,
    // Not disabled: that would drop the keyboard focus the moment the last word is taken.
    'aria-disabled': !ghost,
    onPointerDown: (event: PointerEvent) => {
      byMouse.current = event.pointerType === 'mouse'
    },
    onClick: (event: MouseEvent) => {
      if (!ghost) return
      press(which)
      take(which)
      // With a mouse there is a keyboard too: from here on the real keys work. A finger must not open one.
      if (byMouse.current && event.detail > 0) field.current?.focus({ preventScroll: true })
    },
  })

  return (
    <div role="group" aria-label="Try Tabbit" className={`try ${tap ? 'try--tap' : ''} ${className}`}>
      <p className="label try__label">Try it here</p>
      <div className="try__line" data-end={caretAtEnd || undefined}>
        {/* Every sentence, unseen, in the same place: the tallest one keeps the room, so nothing below moves. */}
        {lines.map((item) => (
          <p key={item.typed} aria-hidden="true" className="try__type try__room">
            {item.typed + item.ghost}
          </p>
        ))}
        <p aria-hidden="true" className="try__type try__ink">
          {taken === null ? (
            text
          ) : (
            <>
              {text.slice(0, taken)}
              <span key={`${at}-${taken}`} className="try__taken">
                {text.slice(taken)}
              </span>
            </>
          )}
          <span key={`${at}-${text.length}`} className="try__caret" data-after={/\S$/.test(text) || undefined} />
          {ghost && (
            <span key={at} className="try__ghost">
              {ghost}
            </span>
          )}
        </p>
        {tap ? (
          <p className="sr-only">
            {text} {ghost && `Suggestion: ${ghost}`}
          </p>
        ) : (
          <textarea
            ref={field}
            className="try__type try__field"
            aria-label="Try Tabbit: a line to type in"
            aria-describedby="try-keys"
            rows={1}
            maxLength={90}
            spellCheck={false}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            data-gramm="false"
            value={text}
            onChange={(event) => type(event.target.value)}
            onKeyDown={onKeyDown}
            onKeyUp={release}
            onBlur={() => {
              setFocused(false)
              release()
            }}
            onCompositionStart={() => setComposing(true)}
            onCompositionEnd={(event) => onCompositionEnd(event.currentTarget.value)}
            onFocus={(event) => {
              entered.current = true
              setFocused(true)
              event.currentTarget.setSelectionRange(text.length, text.length)
            }}
            onClick={(event) => {
              const el = event.currentTarget
              if (entered.current && el.selectionStart === el.selectionEnd) el.setSelectionRange(text.length, text.length)
              entered.current = false
            }}
            onSelect={(event) => {
              const { selectionStart, selectionEnd, value } = event.currentTarget
              setCaretAtEnd(selectionStart === value.length && selectionEnd === value.length)
            }}
          />
        )}
      </div>

      <div className="try__foot">
        <div className="try__caps">
          <button ref={wordCap} {...cap('word')}>
            <kbd className="try__key">Tab</kbd>
            <span className="sr-only">, </span>one word
          </button>
          <button {...cap('all')}>
            <kbd aria-hidden="true" className="try__key try__key--tick">
              `
            </kbd>
            <span className="sr-only">Backtick, </span>all of it
          </button>
        </div>
        <div className="try__notes">
          {resting ? (
            <p className="try__after">
              <button type="button" className="try__link" data-cursor="hover" onClick={again}>
                Start again
              </button>
              {finished && download && (
                <a href={download} target="_blank" rel="noreferrer" className="try__link" data-cursor="hover">
                  Download for Mac <span aria-hidden="true">↗</span>
                  <span className="sr-only">, opens in a new tab</span>
                </a>
              )}
            </p>
          ) : (
            <p className="try__how">
              {tap || touch ? 'Tap a key to take the grey words.' : focused ? 'Now press Tab. Escape frees the Tab key.' : 'Click the line, then press Tab.'}
            </p>
          )}
          <p>Scripted for this page. The real app runs a model on your Mac.</p>
        </div>
      </div>

      {!tap && (
        <p id="try-keys" className="sr-only">
          {ghost ? `Suggestion: ${ghost} Tab takes one word, the backtick takes all of it. Escape dismisses it, then Tab moves on.` : pausing ? 'The sentence is complete. Tab brings the next one. Escape stops, then Tab moves on.' : 'No suggestion. Tab moves on.'}
        </p>
      )}
      <p role="status" className="sr-only">
        {said}
      </p>
    </div>
  )
}
