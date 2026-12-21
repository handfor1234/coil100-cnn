import { useEffect, useState } from 'react'
import AngleStrip from '../components/AngleStrip'
import { Card, Label, SectionTitle, Skeleton, Stat } from '../components/ui'
import { api, type DatasetInfo } from '../lib/api'

export default function Data() {
  const [info, setInfo] = useState<DatasetInfo | null>(null)
  const [obj, setObj] = useState(1)

  useEffect(() => {
    api.dataset().then(setInfo).catch(() => setInfo(null))
  }, [])

  const test = new Set(info?.test_angles ?? [])
  const n = (x: number) => x.toLocaleString('fr-FR')

  return (
    <>
      <section className="rise mx-auto max-w-[860px] pb-8 pt-6 text-center">
        <h1 className="text-[clamp(36px,4vw+16px,56px)] leading-none font-semibold tracking-display text-ink text-balance">
          Reconnaître 100 objets sous tous les angles.
        </h1>
        <p className="mx-auto mt-4 max-w-[640px] text-md text-ink-2">
          Chaque objet est photographié tous les 5° sur une plaque tournante. Le modèle apprend 60 angles et doit reconnaître l’objet sur 12 angles qu’il n’a jamais vus.
        </p>
      </section>

      <Card className="rise" tone="glass">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <div>
            <h2 className="text-base font-semibold text-ink">Les 7 200 images, d’un coup d’œil</h2>
            <p className="mt-0.5 text-xs text-muted">Une colonne par objet, une ligne par angle. Clique une colonne pour voir l’objet.</p>
          </div>
          <div className="flex items-center gap-3">
            {[
              ['var(--color-gold)', 'Test (12 angles)'],
              ['color-mix(in srgb, var(--color-ink) 18%, transparent)', 'Entraînement (60 angles)'],
            ].map(([bg, l]) => (
              <span key={l} className="flex items-center gap-1.5 text-2xs text-muted">
                <span className="size-2 rounded-[2px]" style={{ background: bg }} />
                {l}
              </span>
            ))}
          </div>
        </div>
        {info ? <AngleStrip testAngles={info.test_angles} selected={obj} onSelect={setObj} /> : <Skeleton className="h-[430px]" />}
      </Card>

      <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          [info ? n(info.objects) : '–', 'objets, donc 100 classes'],
          [info ? n(info.angles) : '–', 'angles par objet, tous les 5°'],
          [info ? n(info.n_train) : '–', 'images d’entraînement (60 × 100)'],
          [info ? n(info.n_test) : '–', 'images de test (12 × 100)'],
        ].map(([v, l]) => (
          <Card key={l}>
            <Stat value={v} label={l} />
          </Card>
        ))}
      </div>

      <SectionTitle title={`Objet ${obj}`}>
        Les 72 angles de l’objet. Les 12 angles encadrés en couleur sont réservés au test : le modèle ne les voit jamais pendant l’entraînement.
      </SectionTitle>
      <div className="mb-4 flex items-center gap-2">
        <Label>Objet</Label>
        <input
          type="number"
          min={1}
          max={100}
          value={obj}
          onChange={(e) => setObj(Math.min(100, Math.max(1, Number(e.target.value) || 1)))}
          aria-label="Numéro de l’objet"
          className="chip h-9 w-20 rounded-full px-3 font-mono text-sm tabular text-ink"
        />
      </div>
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-12">
        {Array.from({ length: 72 }, (_, i) => i * 5).map((a) => (
          <figure key={a} className={`grid-cell surface overflow-hidden rounded-xl ${test.has(a) ? 'surface-gold' : ''}`}>
            <img src={api.image(obj, a)} alt={`Objet ${obj} à ${a}°`} loading="lazy" width={128} height={128} className="aspect-square w-full bg-ink object-cover" />
            <figcaption className="flex justify-between px-2 py-1 font-mono text-2xs tabular text-muted">
              <span>{a}°</span>
              {test.has(a) && <span className="text-gold-ink">test</span>}
            </figcaption>
          </figure>
        ))}
      </div>
    </>
  )
}
