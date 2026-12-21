import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useThemeColors } from '../lib/theme'

/**
 * The dataset as one strip: 100 columns (objects) × 72 rows (angles, 5° apart).
 * Grey marks are training angles, gold rows are the 12 test angles. Click a column to pick an object.
 */
type Props = { testAngles: number[]; selected: number; onSelect: (obj: number) => void }

const OBJECTS = 100
const ROWS = 72
const hex = (h: string) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16))
const rgba = (c: number[], a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`

export default function AngleStrip({ testAngles, selected, onSelect }: Props) {
  const wrap = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [width, setWidth] = useState(0)
  const [hover, setHover] = useState<{ obj: number; row: number; x: number; y: number } | null>(null)
  const [reveal, setReveal] = useState(0)
  const theme = useThemeColors()
  const colors = useMemo(() => ({ ink: hex(theme.ink), gold: hex(theme.gold), blue: hex(theme.blue) }), [theme])
  const test = useMemo(() => new Set(testAngles.map((a) => a / 5)), [testAngles])

  const narrow = width < 640
  const rowH = narrow ? 3 : 4
  const rowGap = narrow ? 1 : 2
  const height = ROWS * (rowH + rowGap) - rowGap
  const pitch = width / OBJECTS

  useLayoutEffect(() => {
    const el = wrap.current
    if (!el) return
    setWidth(Math.floor(el.getBoundingClientRect().width))
    const ro = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // The strip sweeps in from the left once, unless motion is reduced.
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return setReveal(1)
    let raf = 0
    const t0 = performance.now()
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 900)
      setReveal(1 - Math.pow(1 - k, 3))
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [])

  useEffect(() => {
    const cv = canvas.current
    if (!cv || !width) return
    const dpr = window.devicePixelRatio || 1
    cv.width = width * dpr
    cv.height = height * dpr
    const g = cv.getContext('2d')!
    g.scale(dpr, dpr)
    g.clearRect(0, 0, width, height)
    const markW = Math.max(1, pitch - 1.2)
    for (let o = 0; o < OBJECTS; o++) {
      const x = o * pitch
      const on = o + 1 === selected
      const near = hover?.obj === o + 1
      const visible = x < reveal * width
      if (!visible) continue
      for (let r = 0; r < ROWS; r++) {
        const isTest = test.has(r)
        let fill: string
        if (on) fill = isTest ? rgba(colors.gold, 1) : rgba(colors.blue, 0.85)
        else if (isTest) fill = rgba(colors.gold, near ? 1 : 0.78)
        else fill = rgba(colors.ink, near ? 0.34 : 0.12)
        g.fillStyle = fill
        g.fillRect(x, r * (rowH + rowGap), markW, rowH)
      }
    }
  }, [width, height, pitch, selected, hover, reveal, colors, test, rowH, rowGap])

  const at = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const b = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - b.left
    const y = e.clientY - b.top
    return { obj: Math.min(OBJECTS, Math.max(1, Math.floor(x / pitch) + 1)), row: Math.min(ROWS - 1, Math.max(0, Math.floor(y / (rowH + rowGap)))), x, y }
  }

  return (
    <div ref={wrap} className="relative">
      <canvas
        ref={canvas}
        role="img"
        aria-label="Les 7 200 images de COIL-100 : 100 objets en colonnes, 72 angles en lignes"
        style={{ width, height, display: 'block', cursor: 'pointer' }}
        onPointerMove={(e) => setHover(at(e))}
        onPointerLeave={() => setHover(null)}
        onClick={(e) => onSelect(at(e).obj)}
      />
      {hover && (
        <div
          className="surface pointer-events-none absolute z-10 rounded-lg px-2 py-1 text-xs text-ink shadow-md"
          style={{ left: Math.min(hover.x + 12, Math.max(0, width - 150)), top: Math.max(0, hover.y - 38) }}
        >
          <span className="font-mono tabular">objet {hover.obj} · {hover.row * 5}°</span>
          <span className={`ml-2 ${test.has(hover.row) ? 'text-gold-ink' : 'text-muted'}`}>{test.has(hover.row) ? 'test' : 'entraînement'}</span>
        </div>
      )}
    </div>
  )
}
