// MateApp.jsx — Portada y enrutado (hash) del sitio de matemática
import { useEffect, useState } from 'react'
import SeriesFourier from './SeriesFourier'

const leer = () => (window.location.hash || '').replace('#', '')

export default function MateApp() {
  const [vista, setVista] = useState(leer)

  useEffect(() => {
    const f = () => { setVista(leer()); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', f)
    return () => window.removeEventListener('hashchange', f)
  }, [])

  const abrir = (v) => ({
    role: 'link', tabIndex: 0,
    onClick: () => { window.location.hash = v },
    onKeyDown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); window.location.hash = v } },
  })
  const luz = (e) => {
    const card = e.target.closest?.('.calculator-card')
    if (!card) return
    const r = card.getBoundingClientRect()
    card.style.setProperty('--mx', `${e.clientX - r.left}px`)
    card.style.setProperty('--my', `${e.clientY - r.top}px`)
  }

  if (vista === 'fourier') return <SeriesFourier onBack={() => { window.location.hash = '' }} />

  return (
    <main className="mate-menu">
      <nav className="mate-nav">
        <span className="mate-brand">
          <span className="mate-brand-mark" aria-hidden="true">∑</span>
          Calculadora Matemática
        </span>
        <a className="mate-switch glass" href="/">Calculadora estadística →</a>
      </nav>

      <section className="mate-hero">
        <p className="mate-eyebrow">Facultad de Ingeniería y Tecnología · Universidad de Montemorelos</p>
        <h1>Series de Fourier, paso a paso</h1>
        <p>
          Define una función escalonada a trozos, obtén los coeficientes a₀, aₙ y bₙ con su desarrollo,
          lee la serie resultante y compárala con la función original eligiendo cuántos términos usar.
        </p>
        <p className="mate-formula">f(x) ≈ a₀/2 + Σ [ aₙ cos(nωx) + bₙ sen(nωx) ]</p>
        <svg className="mate-wave" viewBox="0 0 400 160" fill="none" aria-hidden="true">
          <path d="M0 110 H100 V50 H200 V110 H300 V50 H400" stroke="#ffd98f" strokeWidth="3" pathLength="1" />
          <path d="M0 100 C25 40 75 40 100 70 S175 120 200 85 S275 30 300 70 S375 120 400 70" stroke="#7ee8d6" strokeWidth="3" pathLength="1" />
        </svg>
      </section>

      <div className="menu-head" style={{ marginTop: 40 }}>
        <h2 className="menu-title">Herramientas</h2>
        <span className="menu-count">1 herramienta</span>
      </div>
      <div className="calculator-grid" onMouseMove={luz}>
        <div className="calculator-card stagger" style={{ '--i': 0 }} {...abrir('fourier')}>
          <div className="card-top">
            <div className="card-icon" style={{ fontSize: '1.7rem' }} aria-hidden="true">∿</div>
            <span className="card-tag">Análisis</span>
          </div>
          <h3>Series de Fourier</h3>
          <p>Funciones escalonadas a trozos: coeficientes a₀, aₙ y bₙ, la serie y la gráfica con el n que elijas.</p>
          <span className="card-go" aria-hidden="true">Abrir →</span>
        </div>
      </div>
    </main>
  )
}
