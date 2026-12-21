import { useEffect, useRef, useState } from 'react'
import { BarRow, Card, Label, PageHead, Pill, Segmented } from '../components/ui'
import { api, type DatasetInfo, type Prediction } from '../lib/api'
import { percent } from '../lib/meta'

export default function Predict() {
  const [models, setModels] = useState<{ name: string; acc: number }[]>([])
  const [info, setInfo] = useState<DatasetInfo | null>(null)
  const [model, setModel] = useState('')
  const [source, setSource] = useState<'test' | 'file'>('test')
  const [obj, setObj] = useState(1)
  const [angle, setAngle] = useState(15)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [pred, setPred] = useState<Prediction | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [shown, setShown] = useState(false)
  const seq = useRef(0)

  useEffect(() => {
    Promise.all([api.results(), api.dataset()])
      .then(([r, d]) => {
        const ranked = [...r.results].sort((a, b) => b.test_acc - a.test_acc || a.params - b.params).map((x) => ({ name: x.model, acc: x.test_acc }))
        setModels(ranked)
        setModel(ranked[0]?.name ?? '')
        setInfo(d)
        setAngle(d.test_angles[0] ?? 15)
      })
      .catch((e) => setError((e as Error).message))
  }, [])

  useEffect(() => {
    if (!model) return
    const id = ++seq.current
    const run = source === 'test' ? api.predict(model, obj, angle) : file ? api.predictUpload(model, file) : null
    if (!run) return setPred(null)
    setShown(false)
    run
      .then((p) => {
        if (id !== seq.current) return
        setError(null)
        setPred(p)
        requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)))
      })
      .catch((e) => id === seq.current && setError((e as Error).message))
  }, [model, source, obj, angle, file])

  useEffect(() => {
    if (!file) return setPreview(null)
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const guess = pred?.top[0]
  const right = pred && pred.truth !== null && guess?.object === pred.truth

  return (
    <>
      <PageHead title="Montre un objet, le CNN répond.">
        Prends un angle de test ou envoie ton image : le modèle donne ses cinq meilleures hypothèses.
      </PageHead>

      {models.length === 0 && !error ? (
        <Card><p className="text-sm text-ink-2">Aucun modèle entraîné pour l’instant. Lance un entraînement dans l’onglet Entraîner.</p></Card>
      ) : (
        <>
          <Card tone="glass" className="rise">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
              <div className="flex items-center gap-3">
                <Label>Modèle</Label>
                <Segmented value={model} onChange={setModel} options={models.map((m) => ({ value: m.name, label: m.name }))} />
              </div>
              <Segmented value={source} onChange={setSource} options={[{ value: 'test', label: 'Image de test' }, { value: 'file', label: 'Mon image' }]} />
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
              {source === 'test' ? (
                <>
                  <label className="flex items-center gap-2">
                    <Label>Objet</Label>
                    <input type="number" min={1} max={100} value={obj} onChange={(e) => setObj(Math.min(100, Math.max(1, Number(e.target.value) || 1)))} className="chip h-9 w-20 rounded-full px-3 font-mono text-sm tabular text-ink" />
                  </label>
                  <label className="flex items-center gap-2">
                    <Label>Angle de test</Label>
                    <select value={angle} onChange={(e) => setAngle(Number(e.target.value))} className="chip h-9 rounded-full px-3 font-mono text-sm tabular text-ink">
                      {info?.test_angles.map((a) => <option key={a} value={a}>{a}°</option>)}
                    </select>
                  </label>
                </>
              ) : (
                <label className="btn-ghost inline-flex h-9 cursor-pointer items-center rounded-full px-4 text-sm font-medium">
                  {file ? file.name : 'Choisir une image'}
                  <input type="file" accept="image/png,image/jpeg" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
                </label>
              )}
            </div>
          </Card>

          {error && <p className="mt-3 rounded-xl bg-red-soft px-4 py-3 text-sm text-red-ink">{error}</p>}

          {pred && guess && (
            <div className="rise mt-3 grid grid-cols-1 gap-3 lg:grid-cols-[260px_1fr]">
              <Card className="self-start">
                <img
                  src={source === 'test' ? api.image(obj, angle) : (preview ?? '')}
                  alt="Image envoyée au modèle"
                  className="aspect-square w-full rounded-xl bg-ink object-cover"
                />
                <p className="mt-2 text-xs text-muted">{source === 'test' ? `Objet ${obj} à ${angle}°, image de test.` : 'Redimensionnée en 64×64 pour le modèle.'}</p>
              </Card>
              <Card>
                <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-semibold text-ink">Objet {guess.object}</h2>
                    <p className="mt-0.5 text-xs text-muted">{pred.model} est sûr à {percent(guess.p)}.</p>
                  </div>
                  {pred.truth !== null && <Pill tone={right ? 'up' : 'down'}>{right ? 'correct' : `erreur · vrai objet ${pred.truth}`}</Pill>}
                </div>
                {pred.top.map((t, i) => (
                  <BarRow key={t.object} name={`Objet ${t.object}`} note={t.object === pred.truth ? 'vrai objet' : undefined} value={t.p} shown={shown} focus={i === 0} text={percent(t.p)} delay={i * 50} />
                ))}
              </Card>
            </div>
          )}
        </>
      )}
    </>
  )
}
