// Colour tokens for scripts. Every colour is a CSS variable (`--color-*` in index.css); the
// canvas (CorpusStrip) and the charts (Recharts, SVG attributes) need real colour strings.
import { useMemo } from 'react'

/** The colour tokens a script can read (the same names as the CSS `--color-*` variables). */
export const TOKENS = [
  'paper', 'paper-2', 'card', 'rule', 'ink', 'ink-2', 'muted', 'bar',
  'gold', 'gold-ink', 'gold-soft', 'blue', 'blue-ink', 'blue-soft',
  'green', 'green-ink', 'green-soft', 'red', 'red-ink', 'red-soft',
  'aurora-1', 'aurora-2', 'aurora-3', 'aurora-4',
  'approach-semantic', 'approach-hierarchical', 'approach-bm25', 'approach-hybrid',
  'approach-hybrid-ref', 'approach-dense-rerank', 'approach-advanced',
] as const
export type Token = (typeof TOKENS)[number]
export type ThemeColors = Record<Token, string>

/** The value of a CSS variable on <html>, e.g. cssVar('--color-ink'). */
export function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
}

/** Turns 'var(--x)' into the colour it stands for. */
export function resolveColor(color: string): string {
  const m = color.match(/^var\((--[\w-]+)\)$/)
  return m ? cssVar(m[1]) || color : color
}

/** Every colour token, resolved to a real colour string. */
export function useThemeColors(): ThemeColors {
  return useMemo(() => Object.fromEntries(TOKENS.map((t) => [t, cssVar(`--color-${t}`)])) as ThemeColors, [])
}
