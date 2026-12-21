import { CircleAlert, Menu, X } from 'lucide-react'
import { Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { api } from '../lib/api'

export const NAV = [
  { to: '/', label: 'Données', title: 'Les données', description: 'COIL-100 : 100 objets photographiés sous 72 angles. 60 angles pour entraîner, 12 pour tester, pour chaque objet.' },
  { to: '/entrainer', label: 'Entraîner', title: 'Entraîner les CNN', description: 'Choisis les architectures et le nombre d’époques, et suis l’entraînement en direct.' },
  { to: '/resultats', label: 'Résultats', title: 'Résultats du benchmark', description: 'Précision de test, taille et temps d’entraînement de cinq CNN sur les 1 200 images de test.' },
  { to: '/predire', label: 'Prédire', title: 'Prédire un objet', description: 'Un modèle entraîné donne ses cinq meilleures hypothèses pour une image de test ou la tienne.' },
]

/** Segmented navigation: a marker slides under the hovered item and rests on the current page. */
function DesktopNav() {
  const { pathname } = useLocation()
  const list = useRef<HTMLDivElement>(null)
  const [hovered, setHovered] = useState<number | null>(null)
  const [clip, setClip] = useState('inset(0 100% 0 0 round 999px)')
  const current = NAV.findIndex((n) => (n.to === '/' ? pathname === '/' : pathname.startsWith(n.to)))
  const target = hovered ?? current
  useEffect(() => setHovered(null), [pathname])

  useLayoutEffect(() => {
    const box = list.current
    const link = target >= 0 ? box?.querySelectorAll<HTMLElement>('a')[target] : undefined
    if (!box) return
    if (!link) return setClip('inset(0 100% 0 0 round 999px)')
    const W = box.clientWidth
    const left = link.offsetLeft
    const right = W - left - link.offsetWidth
    setClip(`inset(0 ${right}px 0 ${left}px round 999px)`)
  }, [target, pathname])

  return (
    <nav aria-label="Pages" className="seg relative hidden rounded-full p-0.5 md:block" onMouseLeave={() => setHovered(null)}>
      <div ref={list} className="relative flex">
        <span aria-hidden className="nav-marker seg-active pointer-events-none absolute inset-0" style={{ clipPath: clip }} />
        {NAV.map((item, i) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            onMouseEnter={() => setHovered(i)}
            onFocus={() => setHovered(i)}
            onBlur={() => setHovered(null)}
            className={({ isActive }) => `relative rounded-full px-3 py-1 text-sm font-medium transition-colors duration-200 ${isActive || hovered === i ? 'text-ink' : 'text-muted'}`}
          >
            {item.label}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}

export default function Layout() {
  const [down, setDown] = useState(false)
  const [menu, setMenu] = useState(false)
  const { pathname } = useLocation()
  const main = useRef<HTMLElement>(null)
  const first = useRef(true)
  const [navigated, setNavigated] = useState(false)

  useEffect(() => {
    api.health().catch(() => setDown(true))
  }, [])

  // Each page has its own title and description; focus moves to the content after navigation.
  useEffect(() => {
    const page = NAV.find((n) => (n.to === '/' ? pathname === '/' : pathname.startsWith(n.to)))
    document.title = page ? `${page.title} · COIL-100` : 'Page introuvable · COIL-100'
    document.querySelector('meta[name="description"]')?.setAttribute('content', page?.description ?? NAV[0].description)
    window.scrollTo({ top: 0 })
    setMenu(false)
    if (first.current) first.current = false
    else {
      setNavigated(true)
      main.current?.focus({ preventScroll: true })
    }
  }, [pathname])

  useEffect(() => {
    if (!menu) return
    const close = (e: KeyboardEvent) => e.key === 'Escape' && setMenu(false)
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [menu])

  const status = down ? { icon: <CircleAlert size={14} />, text: 'API hors ligne', tone: 'text-red-ink' } : { icon: null, text: '', tone: '' }

  return (
    <div className="min-h-screen">
      <div className="page-aura" aria-hidden>
        <span />
        <span />
        <span />
        <span />
      </div>
      <a href="#main" className="skip">
        Aller au contenu
      </a>
      <header className="sticky top-0 z-30 border-b border-rule/70 bg-paper/70 backdrop-blur-xl backdrop-saturate-150">
        <div className="site-wrap flex h-14 items-center justify-between gap-4">
          <NavLink to="/" className="brand flex items-center gap-2 rounded-lg">
            <img src="/logo.svg" alt="" width={24} height={24} className="logo-mark shrink-0" />
            <span className="text-base font-semibold text-ink">COIL-100</span>
            <span className="hidden text-sm text-muted lg:inline">Benchmark de CNN</span>
          </NavLink>

          <DesktopNav />

          <div className="flex items-center justify-end gap-2 md:min-w-[150px]">
            <span className={`hidden items-center gap-1 text-xs md:flex ${status.tone}`}>
              {status.icon}
              {status.text}
            </span>
            <button
              className="chip flex h-9 items-center gap-2 rounded-full px-3 text-sm font-medium text-ink md:hidden"
              aria-expanded={menu}
              aria-controls="mobile-menu"
              onClick={() => setMenu((m) => !m)}
            >
              {menu ? <X size={16} /> : <Menu size={16} />}
              Menu
            </button>
          </div>
        </div>
        {menu && (
          <nav id="mobile-menu" aria-label="Pages" className="rise border-t border-rule px-4 pb-4 pt-2 md:hidden">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) => `flex items-center justify-between border-b border-rule py-3 text-lg font-semibold ${isActive ? 'text-ink' : 'text-muted'}`}
              >
                {item.label}
              </NavLink>
            ))}
            <span className={`mt-3 flex items-center gap-1 text-xs ${status.tone}`}>
              {status.icon}
              {status.text}
            </span>
          </nav>
        )}
      </header>

      <main id="main" ref={main} tabIndex={-1} className="site-wrap site-top pb-12 outline-none">
        {down && (
          <div className="mb-6 rounded-xl border border-red/25 bg-red-soft px-4 py-3 text-sm text-red-ink">
            L’API Python ne répond pas. Lance-la depuis la racine du projet :{' '}
            <code className="font-mono">.venv\Scripts\uvicorn api.main:app --port 8766</code>
          </div>
        )}
        <Suspense fallback={<div className="skeleton h-[60vh]" />}>
          <div key={pathname} className={navigated ? 'page-enter' : undefined}>
            <Outlet />
          </div>
        </Suspense>
      </main>

      <footer className="site-footer">
        <div className="site-wrap">
          <div className="hairline" />
          <div className="grid gap-6 pt-8 sm:grid-cols-[1.4fr_1fr_1.4fr]">
            <div>
              <NavLink to="/" className="brand inline-flex items-center gap-2 rounded-lg">
                <img src="/logo.svg" alt="" width={20} height={20} className="logo-mark" />
                <span className="text-base font-semibold text-ink">COIL-100</span>
              </NavLink>
              <p className="mt-2 max-w-[340px] text-sm text-muted">Cinq architectures CNN comparées pour reconnaître 100 objets sous tous les angles.</p>
            </div>
            <nav aria-label="Pages du site">
              <div className="label mb-2">Pages</div>
              <ul className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                {NAV.map((item) => (
                  <li key={item.to}>
                    <NavLink to={item.to} end={item.to === '/'} className="footer-link">
                      {item.label}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </nav>
            <div>
              <div className="label mb-2">Source</div>
              <p className="text-sm text-ink-2">Columbia Object Image Library (COIL-100), Nene, Nayar et Murase, 1996.</p>
              <p className="mt-1 text-sm text-muted">Mohammed Handache</p>
            </div>
          </div>
          <div className="mt-8 flex flex-col gap-1 text-xs text-muted sm:flex-row sm:justify-between">
            <span>Usage non commercial, selon les conditions de Columbia.</span>
            <span>Deep learning · IRISI S5 · 2026</span>
          </div>
          <div className="footer-mark mt-6" aria-hidden>
            COIL-100
          </div>
        </div>
      </footer>
    </div>
  )
}
