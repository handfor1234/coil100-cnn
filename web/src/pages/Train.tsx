import { LoaderCircle } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, XAxis, YAxis } from 'recharts'
import { Card, ChartCard, PageHead } from '../components/ui'
import { api, type Job, type Results } from '../lib/api'
import { FAMILY, percent, seconds } from '../lib/meta'
import { useThemeColors } from '../lib/theme'

export default function Train() {
  const [arch, setArch] = useState<Results['architectures']>([])
  const [trained, setTrained] = useState<Set<string>>(new Set())
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [epochs, setEpochs] = useState(8)
  const [job, setJob] = useState<Job | null>(null)
  const [error, setError] = useState<string | null>(null)
  const c = useThemeColors()

  const refresh = useCallback(async () => {
    const [r, j] = await Promise.all([api.results(), api.status()])
    setArch(r.architectures)
    setTrained(new Set(r.results.map((x) => x.model)))
    setJob(j)
    return j
  }, [])

  useEffect(() => {
    refresh().then(() => undefined).catch((e) => setError((e as Error).message))
  }, [refresh])

  // While a job runs, ask for its state every 1.5 s.
  useEffect(() => {
    if (!job?.running && !job?.background) return
    const t = setInterval(() => refresh().catch(() => undefined), 1500)
    return () => clearInterval(t)
  }, [job?.running, job?.background, refresh])

  useEffect(() => {
    if (arch.length && picked.size === 0) setPicked(new Set(arch.filter((a) => !trained.has(a.name)).map((a) => a.name)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arch, trained])

  const toggle = (name: string) =>
    setPicked((p) => {
      const next = new Set(p)
      if (next.has(name)) next.delete(name)
      else next.add(name)
      return next
    })

  const start = async () => {
    setError(null)
    try {
      await api.train(arch.map((a) => a.name).filter((n) => picked.has(n)), epochs)
      await refresh()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const running = !!job?.running
  const blocked = !!job?.background && !running // un entraînement en ligne de commande tourne déjà
  const history = job?.history
  const curve = history ? history.test_acc.map((v, i) => ({ epoch: i + 1, test: v, train: history.train_acc[i] })) : []

  return (
    <>
      <PageHead title="Entraîner les CNN">
        Choisis les architectures et le nombre d’époques. Chaque modèle est entraîné depuis zéro sur le processeur, puis enregistré pour les résultats.
      </PageHead>

      <Card tone="glass" className="rise">
        <div className="label mb-3">Architectures</div>
        <div className="flex flex-wrap gap-2">
          {arch.map((a) => (
            <button
              key={a.name}
              onClick={() => toggle(a.name)}
              disabled={running || blocked}
              aria-pressed={picked.has(a.name)}
              title={a.about}
              className={`chip chip-lift flex items-baseline gap-2 rounded-full px-3 py-1 text-sm disabled:opacity-50 ${picked.has(a.name) ? 'chip-on' : ''}`}
            >
              <span className="font-medium">{a.name}</span>
              <span className={`text-2xs ${picked.has(a.name) ? 'opacity-70' : 'text-muted'}`}>{trained.has(a.name) ? 'entraîné' : FAMILY[a.name]}</span>
            </button>
          ))}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-x-8 gap-y-4">
          <label className="flex items-center gap-3 text-sm text-ink-2">
            <span className="label">Époques</span>
            <input type="range" min={3} max={30} value={epochs} onChange={(e) => setEpochs(Number(e.target.value))} disabled={running || blocked} className="w-44 accent-[var(--color-gold)]" aria-label="Nombre d’époques" />
            <span className="w-6 font-mono text-sm tabular text-ink">{epochs}</span>
          </label>
          <button onClick={start} disabled={running || blocked || picked.size === 0} className="btn-primary flex h-9 items-center gap-2 rounded-full px-5 text-sm font-medium disabled:opacity-35">
            {(running || blocked) && <LoaderCircle size={16} className="spin" />}
            {running ? 'Entraînement en cours' : blocked ? 'Entraînement en arrière-plan' : 'Lancer l’entraînement'}
          </button>
          <span className="text-xs text-muted">Sur CPU, compte environ 30 s par époque pour les petits modèles et 2 min pour les plus gros.</span>
        </div>
        {blocked && (
          <p className="mt-4 rounded-xl bg-gold-soft px-4 py-3 text-sm text-gold-ink">
            Un entraînement lancé en ligne de commande tourne déjà. Le bouton se réactive dès qu’il est terminé.
          </p>
        )}
        {error && <p className="mt-4 rounded-xl bg-red-soft px-4 py-3 text-sm text-red-ink">{error}</p>}
      </Card>

      {(running || job?.done.length || job?.error) && (
        <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-[1.4fr_1fr]">
          <ChartCard
            title={running && job?.current ? `${job.current} · époque ${job.epoch}/${job.epochs}` : 'Entraînement terminé'}
            sub="Précision à chaque époque, sur l’entraînement et sur les 12 angles de test."
            aside={history && <span className="font-mono text-lg font-semibold tracking-display tabular text-ink">{percent(history.test_acc.at(-1) ?? 0)}</span>}
          >
            <div className="mb-3 h-2 rounded-full bg-paper-2">
              <div className="h-full rounded-full bg-gold transition-[width] duration-500" style={{ width: `${running ? ((job?.epoch ?? 0) / (job?.epochs || 1)) * 100 : 100}%` }} />
            </div>
            <div className="h-[220px]">
              <ResponsiveContainer>
                <LineChart data={curve} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke={c.rule} strokeDasharray="3 4" vertical={false} />
                  <XAxis dataKey="epoch" tick={{ fontSize: 11, fill: c.muted }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 1]} tickCount={3} tickFormatter={(v) => `${Math.round(v * 100)} %`} tick={{ fontSize: 11, fill: c.muted }} axisLine={false} tickLine={false} width={46} />
                  <Line dataKey="train" stroke={c['approach-hybrid-ref']} strokeWidth={2} dot={false} isAnimationActive={false} />
                  <Line dataKey="test" stroke={c.gold} strokeWidth={2} dot={false} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 flex gap-4 text-2xs text-muted">
              <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-gold" />Test</span>
              <span className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: c['approach-hybrid-ref'] }} />Entraînement</span>
            </div>
          </ChartCard>

          <ChartCard title="Terminés" sub="Les modèles de cette session.">
            {job?.done.length ? (
              <ul className="space-y-2">
                {job.done.map((d) => (
                  <li key={d.model} className="flex items-baseline justify-between rounded-xl bg-paper-2 px-3 py-2 text-sm">
                    <span className="font-medium text-ink">{d.model}</span>
                    <span className="font-mono text-xs tabular text-ink-2">{percent(d.test_acc)} · {seconds(d.seconds)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">Aucun pour l’instant.</p>
            )}
            {job?.error && <p className="mt-3 rounded-xl bg-red-soft px-3 py-2 text-sm text-red-ink">{job.error}</p>}
          </ChartCard>
        </div>
      )}
    </>
  )
}
