import { useEffect, useState } from 'react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { BarRow, Card, ChartCard, PageHead, Pill, SectionTitle, Skeleton, Stat } from '../components/ui'
import { api, type Results } from '../lib/api'
import { FAMILY, millions, percent, seconds } from '../lib/meta'
import { useThemeColors } from '../lib/theme'

export default function ResultsPage() {
  const [data, setData] = useState<Results | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [shown, setShown] = useState(false)
  const c = useThemeColors()

  useEffect(() => {
    api.results().then(setData).catch((e) => setError((e as Error).message))
  }, [])
  useEffect(() => {
    if (!data) return
    const t = requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)))
    return () => cancelAnimationFrame(t)
  }, [data])

  if (error) return <p className="rounded-xl bg-red-soft px-4 py-3 text-sm text-red-ink">{error}</p>

  const runs = data ? [...data.results].sort((a, b) => b.test_acc - a.test_acc || a.params - b.params) : []
  const best = runs[0]
  const maxParams = Math.max(1, ...runs.map((r) => r.params))
  const maxTime = Math.max(1, ...runs.map((r) => r.seconds))
  const epochs = Math.max(0, ...runs.map((r) => r.history.test_acc.length))
  const curves = Array.from({ length: epochs }, (_, i) => Object.fromEntries([['epoch', i + 1], ...runs.map((r) => [r.model, r.history.test_acc[i]])]))

  return (
    <>
      <PageHead title="Ce que disent les mesures">
        Cinq CNN, les mêmes données, le même protocole : 60 angles pour apprendre, 12 angles par objet pour mesurer, soit 1 200 images de test.
      </PageHead>

      {!data ? (
        <div aria-busy="true">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[88px]" />)}</div>
          <Skeleton className="mt-3 h-[320px]" />
        </div>
      ) : !best ? (
        <Card>
          <p className="text-sm text-ink-2">Aucun modèle entraîné pour l’instant. Lance un entraînement dans l’onglet Entraîner.</p>
        </Card>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Card><Stat value={percent(best.test_acc)} label={`meilleure précision · ${best.model}`} /></Card>
            <Card><Stat value={millions(best.params)} label="paramètres du meilleur" /></Card>
            <Card><Stat value={seconds(best.seconds)} label="temps d’entraînement du meilleur" /></Card>
            <Card><Stat value={`${best.n_errors} / ${best.n_test}`} label="erreurs du meilleur sur le test" /></Card>
          </div>

          <ChartCard title="Précision de test par modèle" sub="Part des 1 200 images de test dont l’objet est reconnu. Le meilleur en couleur ; à égalité, le plus léger.">
            {runs.map((r, i) => (
              <BarRow key={r.model} name={r.model} note={FAMILY[r.model]} value={r.test_acc} shown={shown} focus={r === best} text={percent(r.test_acc)} delay={i * 50} />
            ))}
          </ChartCard>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            <ChartCard title="Précision pendant l’entraînement" sub="Précision de test à chaque époque. Le meilleur modèle est le seul en couleur.">
              <div className="h-[240px]">
                <ResponsiveContainer>
                  <LineChart data={curves} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid stroke={c.rule} strokeDasharray="3 4" vertical={false} />
                    <XAxis dataKey="epoch" tick={{ fontSize: 11, fill: c.muted }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 1]} tickCount={3} tickFormatter={(v) => `${Math.round(v * 100)} %`} tick={{ fontSize: 11, fill: c.muted }} axisLine={false} tickLine={false} width={46} />
                    <Tooltip formatter={(v) => percent(Number(v))} contentStyle={{ background: c.card, border: `1px solid ${c.rule}`, borderRadius: 8, fontSize: 12, boxShadow: '0 2px 8px rgb(0 0 0 / 0.08)' }} />
                    {runs.filter((r) => r !== best).map((r) => (
                      <Line key={r.model} dataKey={r.model} stroke={c['approach-hybrid-ref']} strokeWidth={1.5} dot={false} isAnimationActive={false} />
                    ))}
                    <Line dataKey={best.model} stroke={c.gold} strokeWidth={2.5} dot={false} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>

            <ChartCard title="Coût de chaque modèle" sub="Nombre de paramètres et temps d’entraînement, sur le processeur.">
              <div className="label mb-1">Paramètres</div>
              {runs.map((r, i) => (
                <BarRow key={r.model} name={r.model} value={r.params / maxParams} shown={shown} text={millions(r.params)} delay={i * 50} />
              ))}
              <div className="label mb-1 mt-4">Temps d’entraînement</div>
              {runs.map((r, i) => (
                <BarRow key={r.model} name={r.model} value={r.seconds / maxTime} shown={shown} text={seconds(r.seconds)} delay={i * 50} />
              ))}
            </ChartCard>
          </div>

          <SectionTitle title="Le détail" />
          <Card className="overflow-x-auto !p-0">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="text-left">
                  {['Modèle', 'Test', 'Entraînement', 'Écart', 'Paramètres', 'Temps', 'Époques'].map((h) => (
                    <th key={h} className="label px-4 py-3 font-medium">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {runs.map((r) => {
                  const train = r.history.train_acc.at(-1) ?? 0
                  const gap = (train - r.test_acc) * 100
                  return (
                    <tr key={r.model} className="border-t border-rule">
                      <td className={`px-4 py-3 ${r === best ? 'font-semibold text-ink' : 'text-ink-2'}`}>{r.model}</td>
                      <td className={`px-4 py-3 font-mono text-xs tabular ${r === best ? 'font-semibold text-gold-ink' : 'text-ink-2'}`}>{percent(r.test_acc, 2)}</td>
                      <td className="px-4 py-3 font-mono text-xs tabular text-ink-2">{percent(train, 2)}</td>
                      <td className="px-4 py-3"><Pill tone={Math.abs(gap) < 2 ? 'flat' : gap > 0 ? 'down' : 'up'}>{gap > 0 ? '+' : ''}{gap.toFixed(1)} pt</Pill></td>
                      <td className="px-4 py-3 font-mono text-xs tabular text-ink-2">{r.params.toLocaleString('fr-FR')}</td>
                      <td className="px-4 py-3 font-mono text-xs tabular text-ink-2">{seconds(r.seconds)}</td>
                      <td className="px-4 py-3 font-mono text-xs tabular text-ink-2">{r.epochs}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </Card>

          {best.top_confusions.length > 0 && (
            <>
              <SectionTitle title={`Les erreurs de ${best.model}`}>Objets les plus souvent confondus : vrai objet, puis objet prédit.</SectionTitle>
              <div className="flex flex-wrap gap-2">
                {best.top_confusions.map(([k, v]) => (
                  <span key={k} className="chip rounded-full px-3 py-1 text-sm">
                    objet {k.replace('->', ' pris pour ')} <span className="font-mono text-xs tabular text-muted">×{v}</span>
                  </span>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </>
  )
}
