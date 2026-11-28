import { useState, useEffect } from 'react'
import './App.css'
import DistribucionNormal from './components/DistribucionNormal'
import DistribucionTStudent from './components/DistribucionTStudent'
import DistribucionDiscreta from './components/DistribucionDiscreta'
import DistribucionChiF from './components/DistribucionChiF'
import Inferencia from './components/Inferencia'
import AnovaFisher from './components/AnovaFisher'
import TamanoMuestra from './components/TamanoMuestra'
import RegresionSimple from './components/RegresionSimple'
import RegresionMultiple from './components/RegresionMultiple'
import ColeccionProblemas from './components/ColeccionProblemas'
import VarianzaPanel from './components/VarianzaPanel'
import ValorEsperadoPanel from './components/ValorEsperadoPanel'
import Screen from './components/Screen'
import heroImg from './media/fondo.png' 

const VISTAS = [
  'varianza', 'valor-esperado', 'distribucion-normal', 'distribucion-t',
  'chi-f', 'discretas', 'inferencia', 'anova', 'tamano-muestra',
  'regresion-simple', 'regresion-multiple', 'coleccion-problemas',
]

// La vista vive en el hash de la URL (#varianza, #distribucion-t, …) para que
// el botón "atrás" del navegador regrese al menú en lugar de salir de la app.
const leerVista = () => {
  const h = window.location.hash.replace('#', '')
  return VISTAS.includes(h) ? h : 'menu'
}

function App() {
  const [vista, setVistaState] = useState(leerVista)

  useEffect(() => {
    const alCambiar = () => {
      setVistaState(leerVista())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', alCambiar)
    return () => window.removeEventListener('hashchange', alCambiar)
  }, [])

  const setVista = (v) => {
    if (v === 'menu') {
      history.pushState(null, '', window.location.pathname + window.location.search)
      setVistaState('menu')
    } else {
      window.location.assign('#' + v)
    }
  }

  // Foco de luz que sigue al cursor sobre la tarjeta
  const luz = (e) => {
    const card = e.target.closest?.('.calculator-card')
    if (!card) return
    const r = card.getBoundingClientRect()
    card.style.setProperty('--mx', `${e.clientX - r.left}px`)
    card.style.setProperty('--my', `${e.clientY - r.top}px`)
  }

  // Props para que una tarjeta se comporte como botón (ratón y teclado)
  const abrir = (v) => ({
    role: 'button',
    tabIndex: 0,
    onClick: () => setVista(v),
    onKeyDown: (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        setVista(v)
      }
    },
  })

  if (vista === 'distribucion-normal') {
    return <DistribucionNormal onBack={() => setVista('menu')} />
  }

  if (vista === 'distribucion-t') {
    return <DistribucionTStudent onBack={() => setVista('menu')} />
  }

  if (vista === 'chi-f') {
    return <DistribucionChiF onBack={() => setVista('menu')} />
  }

  if (vista === 'discretas') {
    return <DistribucionDiscreta onBack={() => setVista('menu')} />
  }

  if (vista === 'inferencia') {
    return <Inferencia onBack={() => setVista('menu')} />
  }

  if (vista === 'anova') {
    return <AnovaFisher onBack={() => setVista('menu')} />
  }

  if (vista === 'tamano-muestra') {
    return <TamanoMuestra onBack={() => setVista('menu')} />
  }

  if (vista === 'regresion-simple') {
    return <RegresionSimple onBack={() => setVista('menu')} />
  }

  if (vista === 'regresion-multiple') {
    return <RegresionMultiple onBack={() => setVista('menu')} />
  }

  if (vista === 'coleccion-problemas') {
    return <ColeccionProblemas onBack={() => setVista('menu')} />
  }

  if (vista === 'varianza') {
    return (
      <Screen title="Calculadora de varianza" onBack={() => setVista('menu')}>
        <VarianzaPanel />
      </Screen>
    )
  }

  if (vista === 'valor-esperado') {
    return (
      <Screen title="Valor esperado E(X)" onBack={() => setVista('menu')}>
        <ValorEsperadoPanel />
      </Screen>
    )
  }

  return (
    <main className="menu">
      <h1 className="sr-only">Calculadora de probabilidad y estadística</h1>

      <figure className="poster">
        <img
          src={heroImg}
          alt="Calculadora de probabilidad y estadística — Facultad de Ingeniería y Tecnología, Universidad de Montemorelos"
        />
      </figure>

      <a className="mate-link" href="/matematica.html">
        <span aria-hidden="true">∑</span> Calculadora Matemática: Series de Fourier →
      </a>

      <div className="menu-head">
        <h2 className="menu-title">Calculadoras</h2>
        <span className="menu-count">12 herramientas</span>
      </div>

      <div className="calculator-grid" onMouseMove={luz}>
        <div className="calculator-card stagger" style={{ '--i': 0 }} {...abrir('varianza')}>
          <div className="card-top">
            <div className="card-icon">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <rect x="4" y="4" width="16" height="16" rx="2" /><line x1="8" y1="8" x2="16" y2="8" /><line x1="8" y1="12" x2="16" y2="12" /><line x1="8" y1="16" x2="13" y2="16" />
              </svg>
            </div>
            <span className="card-tag">Descriptiva</span>
          </div>
          <h3>Varianza</h3>
          <p>Calcula la varianza de un conjunto de datos y revisa el procedimiento paso a paso.</p>
          <span className="card-go" aria-hidden="true">Abrir →</span>
        </div>
        <div className="calculator-card stagger" style={{ '--i': 1 }} {...abrir('valor-esperado')}>
          <div className="card-top">
            <div className="card-icon">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <line x1="6" y1="20" x2="6" y2="15" /><line x1="12" y1="20" x2="12" y2="9" /><line x1="18" y1="20" x2="18" y2="4" />
              </svg>
            </div>
            <span className="card-tag">Variables aleatorias</span>
          </div>
          <h3>Valor esperado</h3>
          <p>Obtén E(X) de una variable aleatoria a partir de su función f(x).</p>
          <span className="card-go" aria-hidden="true">Abrir →</span>
        </div>
        <div className="calculator-card stagger" style={{ '--i': 2 }} {...abrir('distribucion-normal')}>
          <div className="card-top">
            <div className="card-icon">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2 19 C7 19 8 5 12 5 C16 5 17 19 22 19" /><line x1="2" y1="19" x2="22" y2="19" />
              </svg>
            </div>
            <span className="card-tag">Distribuciones</span>
          </div>
          <h3>Distribución normal</h3>
          <p>Probabilidades, valores z, dos colas y su inversa sobre la curva normal.</p>
          <span className="card-go" aria-hidden="true">Abrir →</span>
        </div>
        <div className="calculator-card stagger" style={{ '--i': 3 }} {...abrir('distribucion-t')}>
          <div className="card-top">
            <div className="card-icon">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2 19 C6 19 8 9 12 9 C16 9 18 19 22 19" /><path d="M2 14 C6 17 9 6 12 6 C15 6 18 17 22 14" opacity=".5" /><line x1="2" y1="19" x2="22" y2="19" />
              </svg>
            </div>
            <span className="card-tag">Distribuciones</span>
          </div>
          <h3>Distribución t de Student</h3>
          <p>t crítico, valor p, dos colas y α según los grados de libertad.</p>
          <span className="card-go" aria-hidden="true">Abrir →</span>
        </div>
        <div className="calculator-card stagger" style={{ '--i': 4 }} {...abrir('chi-f')}>
          <div className="card-top">
            <div className="card-icon">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2 19 C3 6 6 5 9 12 C12 18 16 18 22 18" /><line x1="2" y1="19" x2="22" y2="19" />
              </svg>
            </div>
            <span className="card-tag">Distribuciones</span>
          </div>
          <h3>Chi-cuadrada y F</h3>
          <p>Valores críticos, valor p y probabilidades para χ² y la F de Fisher.</p>
          <span className="card-go" aria-hidden="true">Abrir →</span>
        </div>
        <div className="calculator-card stagger" style={{ '--i': 5 }} {...abrir('discretas')}>
          <div className="card-top">
            <div className="card-icon">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <line x1="5" y1="20" x2="5" y2="13" /><line x1="10" y1="20" x2="10" y2="6" /><line x1="15" y1="20" x2="15" y2="10" /><line x1="20" y1="20" x2="20" y2="16" />
              </svg>
            </div>
            <span className="card-tag">Distribuciones</span>
          </div>
          <h3>Binomial y Poisson</h3>
          <p>Probabilidades exactas, acumuladas y por intervalo, con su gráfica de barras.</p>
          <span className="card-go" aria-hidden="true">Abrir →</span>
        </div>
        <div className="calculator-card stagger" style={{ '--i': 6 }} {...abrir('inferencia')}>
          <div className="card-top">
            <div className="card-icon">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 12h4l3-7 4 14 3-7h4" />
              </svg>
            </div>
            <span className="card-tag">Inferencia</span>
          </div>
          <h3>Inferencia sobre la media</h3>
          <p>Intervalos de confianza y pruebas de hipótesis con z o t, y su región de rechazo.</p>
          <span className="card-go" aria-hidden="true">Abrir →</span>
        </div>
        <div className="calculator-card stagger" style={{ '--i': 7 }} {...abrir('anova')}>
          <div className="card-top">
            <div className="card-icon">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="6" cy="14" r="2.2" /><circle cx="12" cy="8" r="2.2" /><circle cx="18" cy="16" r="2.2" /><line x1="3" y1="21" x2="21" y2="21" />
              </svg>
            </div>
            <span className="card-tag">Inferencia</span>
          </div>
          <h3>ANOVA y LSD de Fisher</h3>
          <p>Compara varias medias: tabla ANOVA, F crítico, decisión y comparaciones por pares.</p>
          <span className="card-go" aria-hidden="true">Abrir →</span>
        </div>
        <div className="calculator-card stagger" style={{ '--i': 8 }} {...abrir('tamano-muestra')}>
          <div className="card-top">
            <div className="card-icon">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="7" cy="8" r="2" /><circle cx="14" cy="6" r="2" /><circle cx="17" cy="13" r="2" /><circle cx="9" cy="16" r="2" /><line x1="3" y1="21" x2="21" y2="21" />
              </svg>
            </div>
            <span className="card-tag">Muestreo</span>
          </div>
          <h3>Tamaño de muestra</h3>
          <p>Cuántos datos necesitas para estimar una media o una proporción con el margen de error que quieras.</p>
          <span className="card-go" aria-hidden="true">Abrir →</span>
        </div>
        <div className="calculator-card stagger" style={{ '--i': 9 }} {...abrir('regresion-simple')}>
          <div className="card-top">
            <div className="card-icon">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <line x1="3" y1="20" x2="21" y2="20" /><line x1="3" y1="20" x2="3" y2="4" /><line x1="5" y1="17" x2="20" y2="7" /><circle cx="8" cy="15" r="1.2" /><circle cx="13" cy="12" r="1.2" /><circle cx="17" cy="9" r="1.2" />
              </svg>
            </div>
            <span className="card-tag">Regresión</span>
          </div>
          <h3>Regresión simple</h3>
          <p>Recta de mínimos cuadrados, r, R², prueba de la pendiente, predicción y gráficas.</p>
          <span className="card-go" aria-hidden="true">Abrir →</span>
        </div>
        <div className="calculator-card stagger" style={{ '--i': 10 }} {...abrir('regresion-multiple')}>
          <div className="card-top">
            <div className="card-icon">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 20 L12 14 L21 20 Z" /><path d="M3 20 V9 L12 3 L21 9 V20" /><line x1="12" y1="3" x2="12" y2="14" />
              </svg>
            </div>
            <span className="card-tag">Regresión</span>
          </div>
          <h3>Regresión múltiple</h3>
          <p>Varias variables explicativas: coeficientes, R² ajustada, prueba F, pruebas t y residuos.</p>
          <span className="card-go" aria-hidden="true">Abrir →</span>
        </div>
        <div className="calculator-card stagger" style={{ '--i': 11 }} {...abrir('coleccion-problemas')}>
          <div className="card-top">
            <div className="card-icon">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="9" /><polyline points="12 7 12 12 15.5 14" />
              </svg>
            </div>
            <span className="card-tag">Práctica</span>
          </div>
          <h3>Colección de problemas</h3>
          <p>Diez problemas resueltos con su solución y su gráfica.</p>
          <span className="card-go" aria-hidden="true">Abrir →</span>
        </div>
      </div>
    </main>
  )
}

export default App
