export type History = { train_loss: number[]; train_acc: number[]; test_loss: number[]; test_acc: number[] }

export type Run = {
  model: string
  epochs: number
  n_train: number
  n_test: number
  params: number
  seconds: number
  test_acc: number
  best_test_acc: number
  n_errors: number
  history: History
  top_confusions: [string, number][]
}

export type Results = { architectures: { name: string; about: string }[]; results: Run[] }
export type DatasetInfo = { objects: number; angles: number; images: number; n_train: number; n_test: number; test_angles: number[]; size: number }
export type Prediction = { model: string; truth: number | null; top: { object: number; p: number }[] }
export type Job = {
  running: boolean
  background: boolean
  current: string | null
  epoch: number
  epochs: number
  history: History | null
  done: { model: string; test_acc: number; seconds: number }[]
  error: string | null
}

async function get<T>(url: string): Promise<T> {
  const r = await fetch(url)
  if (!r.ok) throw new Error((await r.json().catch(() => ({ detail: r.statusText }))).detail ?? r.statusText)
  return r.json()
}

export const api = {
  health: () => get<{ ok: boolean; models: number }>('/api/health'),
  dataset: () => get<DatasetInfo>('/api/dataset'),
  results: () => get<Results>('/api/results'),
  status: () => get<Job>('/api/train/status'),
  image: (obj: number, angle: number) => `/api/image/${obj}/${angle}`,
  train: async (models: string[], epochs: number) => {
    const r = await fetch('/api/train', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ models, epochs }) })
    if (!r.ok) throw new Error((await r.json().catch(() => ({ detail: r.statusText }))).detail ?? r.statusText)
  },
  predict: (model: string, obj: number, angle: number) => get<Prediction>(`/api/predict?model_name=${encodeURIComponent(model)}&obj=${obj}&angle=${angle}`),
  predictUpload: async (model: string, file: File) => {
    const form = new FormData()
    form.append('file', file)
    const r = await fetch(`/api/predict/upload?model_name=${encodeURIComponent(model)}`, { method: 'POST', body: form })
    if (!r.ok) throw new Error((await r.json().catch(() => ({ detail: r.statusText }))).detail ?? r.statusText)
    return (await r.json()) as Prediction
  },
}
