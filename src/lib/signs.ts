import { signs, type Sign } from '../content/marks'

// Finds the words in a text that carry a small picture. No React, no DOM.

export type Token = string | { word: string; sign: Sign; after: string }

const escape = (word: string) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const words = Object.keys(signs).sort((a, b) => b.length - a.length)
// The punctuation behind a word stays with it, so a comma never starts a line on its own.
const FIND = new RegExp(`(?<![\\w-])(${words.map(escape).join('|')})(?![\\w-])([.,;:)]*)`, 'g')

const keyOf = (sign: Sign) => ('mark' in sign ? sign.mark : 'app' in sign ? sign.app : sign.photo)

/** Splits texts that belong together (the paragraphs of one description) at the words that get a picture.
 *  Each picture is shown once, at its first mention. `skip` names an app whose own page this is. */
export function withSigns(texts: readonly string[], skip?: string): Token[][] {
  const seen = new Set<string>(skip ? [skip] : [])
  return texts.map((text) => {
    const tokens: Token[] = []
    let from = 0
    for (const hit of text.matchAll(FIND)) {
      const sign = signs[hit[1]]
      if (seen.has(keyOf(sign))) continue
      seen.add(keyOf(sign))
      if (hit.index > from) tokens.push(text.slice(from, hit.index))
      tokens.push({ word: hit[1], sign, after: hit[2] })
      from = hit.index + hit[0].length
    }
    if (from < text.length) tokens.push(text.slice(from))
    return tokens
  })
}

/** The picture of a name in a list ('React 19', 'Tailwind CSS 4'), if it starts with a known word. */
export function signOf(name: string): Sign | undefined {
  const word = words.find((w) => name === w || name.startsWith(`${w} `))
  return word ? signs[word] : undefined
}
