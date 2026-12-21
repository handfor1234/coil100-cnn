import type { ReactNode } from 'react'

/** Title block at the top of a page. */
export function PageHead({ title, children, aside }: { title: ReactNode; children?: ReactNode; aside?: ReactNode }) {
  return (
    <section className="rise mb-8 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
      <div>
        <h1 className="text-[clamp(28px,2.2vw+16px,40px)] leading-[1.05] font-semibold tracking-display text-ink text-balance">{title}</h1>
        {children && <p className="mt-2 max-w-[620px] text-base text-ink-2">{children}</p>}
      </div>
      {aside}
    </section>
  )
}

/** Title of a section within a page. */
export function SectionTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="section-gap mb-4">
      <h2 className="text-lg font-semibold text-ink">{title}</h2>
      {children && <p className="mt-1 max-w-[680px] text-sm text-muted">{children}</p>}
    </div>
  )
}

/** A small uppercase label above a group of controls or a figure. */
export function Label({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`label ${className}`}>{children}</div>
}

/** A white card. `tone="glass"` for panels that float over the aura, `tone="well"` for a grey stage. */
export function Card({ children, className = '', tone = 'surface' }: { children: ReactNode; className?: string; tone?: 'surface' | 'glass' | 'well' }) {
  return <div className={`${tone} rounded-2xl p-4 ${className}`}>{children}</div>
}

export function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="min-w-[96px]">
      <div className="text-xl font-semibold tracking-display text-ink tabular">{value}</div>
      <div className="mt-1 text-xs text-muted">{label}</div>
    </div>
  )
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`skeleton ${className}`} />
}

/** Segmented control: a grey track, the current option a white pill. */
export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="seg inline-flex rounded-full p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          aria-pressed={value === o.value}
          className={`seg-option rounded-full px-3 py-1 text-sm font-medium ${value === o.value ? 'seg-active' : ''}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** A tiny delta pill. */
export function Pill({ children, tone = 'up' }: { children: ReactNode; tone?: 'up' | 'down' | 'flat' }) {
  const cls = tone === 'up' ? 'bg-green-soft text-green-ink' : tone === 'down' ? 'bg-red-soft text-red-ink' : 'bg-paper-2 text-muted'
  return <span className={`rounded-full px-1.5 py-0.5 font-mono text-2xs font-medium tabular ${cls}`}>{children}</span>
}

/** A card with a compact header: title, one-line subtitle and a control or legend on the right. */
export function ChartCard({ title, sub, aside, children, className = '' }: { title: string; sub?: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <Card className={className}>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-ink">{title}</h2>
          {sub && <p className="mt-0.5 text-xs text-muted">{sub}</p>}
        </div>
        {aside}
      </div>
      {children}
    </Card>
  )
}

/** One horizontal bar per row: name, track, value. The focus row is coloured, the rest grey. */
export function BarRow({ name, note, value, shown, focus, text, delay = 0 }: { name: string; note?: string; value: number; shown: boolean; focus?: boolean; text: string; delay?: number }) {
  return (
    <div className="grid grid-cols-[1fr_92px] items-center gap-x-3 gap-y-1 py-1.5 sm:grid-cols-[140px_1fr_92px]">
      <div className="col-span-2 flex items-baseline gap-2 sm:col-span-1">
        <span className={`whitespace-nowrap text-sm ${focus ? 'font-semibold text-ink' : 'text-ink-2'}`}>{name}</span>
        {note && <span className="text-2xs text-muted">{note}</span>}
      </div>
      <div className="h-2 rounded-full bg-paper-2">
        <div
          className="h-full rounded-full transition-[width] duration-700 ease-out motion-reduce:transition-none"
          style={{ width: shown ? `${Math.max(0, Math.min(1, value)) * 100}%` : 0, background: focus ? 'var(--color-gold)' : 'color-mix(in srgb, var(--color-muted) 45%, var(--color-card))', transitionDelay: `${delay}ms` }}
        />
      </div>
      <div className={`text-right font-mono text-xs tabular ${focus ? 'font-semibold text-gold-ink' : 'text-ink-2'}`}>{text}</div>
    </div>
  )
}
