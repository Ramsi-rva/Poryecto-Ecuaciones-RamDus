// ─────────────────────────────────────────────────────────────
// SeriesFourier.jsx — Calculadora y graficadora de series de Fourier
// para funciones escalonadas a trozos.
// ─────────────────────────────────────────────────────────────

import { useEffect, useMemo, useRef, useState } from 'react'
import Screen from '../components/Screen'
import XYChart from '../components/XYChart'
import { Field, Tiles, Step, Stage } from '../components/ui'
import { definirFuncion, definirExpresion, valorExpr, coeficientes, sumaParcial, errorRMS, simetria, fmtNum, fmtPi } from '../utils/fourier'

const NMAX = 200
const NSLIDER = 100

const PRESETS = [
  { titulo: 'Onda cuadrada', a: '-pi', b: 'pi', filas: [['-pi', '0', '-1'], ['0', 'pi', '1']] },
  { titulo: 'Escalón 0 / 1', a: '-pi', b: 'pi', filas: [['-pi', '0', '0'], ['0', 'pi', '1']] },
  { titulo: 'Pulso rectangular', a: '-pi', b: 'pi', filas: [['-pi', '-pi/2', '0'], ['-pi/2', 'pi/2', '1'], ['pi/2', 'pi', '0']] },
  { titulo: 'Escalera (3 niveles)', a: '0', b: '3', filas: [['0', '1', '1'], ['1', '2', '2'], ['2', '3', '3']] },
  { titulo: 'Pulso asimétrico', a: '0', b: '2pi', filas: [['0', 'pi/2', '3'], ['pi/2', '2pi', '0']] },
]

// Ejercicios de la Actividad 4.3 (la actividad usa a₀ = promedio de f)
const PDF_PRESETS = [
  {
    titulo: 'i) x² en (−π, π)', a: '-pi', b: 'pi', f: 'x^2', param: '1',
    ref: 'f(x) = π²/3 + Σ [ 4(−1)ⁿ/n² ] cos(nx)',
  },
  {
    titulo: 'ii) x² en (0, 2π)', a: '0', b: '2pi', f: 'x^2', param: '1',
    ref: 'f(x) = 4π²/3 + Σ [ (4/n²) cos(nx) − (4π/n) sen(nx) ]',
  },
  {
    titulo: 'iii) eᵃˣ en (−π, π)', a: '-pi', b: 'pi', f: 'e^(a*x)', param: '1',
    ref: 'f(x) = senh(aπ)/(aπ) + Σ [ 2 senh(aπ)(−1)ⁿ / (π(a² + n²)) ] (a cos(nx) − n sen(nx))',
  },
  {
    titulo: 'iv) (π − x)·sen x en (−π, π)', a: '-pi', b: 'pi', f: '(pi - x)*sin(x)', param: '1',
    ref: 'f(x) = −1 + ½ cos x + π sen x + Σ (n≥2) [ 2(−1)ⁿ/(n² − 1) ] cos(nx)',
  },
]

let contador = 0
const nuevaFila = (x1 = '', x2 = '', c = '') => ({ id: ++contador, x1, x2, c })
const filasDe = (preset) => preset.filas.map(([x1, x2, c]) => nuevaFila(x1, x2, c))

const menos = (s) => s.replace('-', '−')
const signo = (v) => (v < 0 ? '−' : '+')
const EPS = 1e-9

// ── Funciones puras (fuera del componente) ───────────────────

// Segmentos de f (huecos = 0) repetidos en `periodos` periodos
function segmentos(def, periodos) {
  const { a, b, T, tramos } = def
  const base = []
  let x = a
  for (const t of tramos) {
    if (t.x1 > x + 1e-12) base.push([x, t.x1, 0])
    base.push([t.x1, t.x2, t.c])
    x = t.x2
  }
  if (b > x + 1e-12) base.push([x, b, 0])
  const k0 = periodos === 3 ? -1 : 0
  const k1 = periodos === 3 ? 1 : 0
  const out = []
  for (let k = k0; k <= k1; k++) base.forEach(([p, q, c]) => out.push([[p + k * T, c], [q + k * T, c]]))
  return out
}

function construirGrafica(def, coef, N, periodos) {
  const { a, T } = def
  const k0 = periodos === 3 ? -1 : 0
  const x0 = a + k0 * T
  const x1 = x0 + periodos * T
  const muestras = Math.min(3200, Math.max(500, 14 * N * periodos))
  const pts = []
  for (let i = 0; i <= muestras; i++) {
    const x = x0 + ((x1 - x0) * i) / muestras
    pts.push([x, sumaParcial(def, coef, N, x)])
  }
  let originales
  if (def.modo === 'expr') {
    const m = Math.min(1200, 400 * periodos)
    const fp = []
    for (let i = 0; i <= m; i++) {
      const x = x0 + ((x1 - x0) * i) / m
      const y = valorExpr(def, x)
      if (Number.isFinite(y)) fp.push([x, y])
    }
    originales = [{ pts: fp, color: '#ffd98f', width: 3.2 }]
  } else {
    originales = segmentos(def, periodos).map((pts2) => ({ pts: pts2, color: '#ffd98f', width: 3.2 }))
  }
  const curves = [
    ...originales,
    { pts, color: '#7ee8d6', width: 2.2 },
  ]
  return { curves }
}

// Texto de la serie S_N(x), omitiendo términos nulos
function textoSerie(def, coef, N, max = 14) {
  const w = def.w
  const wTxt = Math.abs(w - 1) < 1e-9 ? '' : fmtNum(w, 4)
  const argTxt = (n) => (wTxt ? `${n === 1 ? '' : `${n}·`}${wTxt}x` : `${n === 1 ? '' : n}x`)
  const c0 = coef.mitad ? coef.a0 / 2 : coef.a0
  let s = `S${N}(x) = ${menos(fmtNum(c0))}`
  let usados = 0
  let corte = false
  for (let n = 1; n <= N; n++) {
    const parts = []
    if (Math.abs(coef.an[n]) > EPS) parts.push([coef.an[n], `cos(${argTxt(n)})`])
    if (Math.abs(coef.bn[n]) > EPS) parts.push([coef.bn[n], `sen(${argTxt(n)})`])
    for (const [v, f] of parts) {
      if (usados >= max) { corte = true; break }
      s += ` ${signo(v)} ${fmtNum(Math.abs(v))} ${f}`
      usados++
    }
    if (corte) break
  }
  return corte ? `${s} + …` : s
}

function terminosNoNulos(coef, N) {
  let k = 0
  for (let n = 1; n <= N; n++) {
    if (Math.abs(coef.an[n]) > EPS) k++
    if (Math.abs(coef.bn[n]) > EPS) k++
  }
  return k
}

const termino = (n, w, x) => n * w * x

// ── Componente ───────────────────────────────────────────────

export default function SeriesFourier({ onBack }) {
  const [modo, setModo] = useState('expr')
  const [a, setA] = useState(PDF_PRESETS[0].a)
  const [b, setB] = useState(PDF_PRESETS[0].b)
  const [filas, setFilas] = useState(() => filasDe(PRESETS[0]))
  const [fTxt, setFTxt] = useState(PDF_PRESETS[0].f)
  const [param, setParam] = useState(PDF_PRESETS[0].param)
  const [ref, setRef] = useState({ txt: PDF_PRESETS[0].ref, key: `${PDF_PRESETS[0].a}|${PDF_PRESETS[0].b}|${PDF_PRESETS[0].f}` })
  const [n, setN] = useState(5)
  const [mitad, setMitad] = useState('prom')
  const [periodos, setPeriodos] = useState(3)
  const [reproduce, setReproduce] = useState(false)
  const [detalleN, setDetalleN] = useState(1)
  const [verTodos, setVerTodos] = useState(false)
  const [msg, setMsg] = useState('')
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])

  const activo = reproduce && n < NSLIDER
  useEffect(() => {
    if (!activo) return undefined
    const id = setInterval(() => setN((p) => Math.min(NSLIDER, p + 1)), 220)
    return () => clearInterval(id)
  }, [activo])

  const def = useMemo(
    () => (modo === 'expr' ? definirExpresion(a, b, fTxt, param) : definirFuncion(a, b, filas)),
    [modo, a, b, filas, fTxt, param],
  )
  const coef = useMemo(() => (def.error ? null : coeficientes(def, NMAX, mitad === 'mitad')), [def, mitad])

  const setNum = (v) => {
    const k = Math.round(Number(v))
    setN(Number.isFinite(k) ? Math.min(NMAX, Math.max(1, k)) : 1)
  }
  const cambiarFila = (id, campo, v) => setFilas((fs) => fs.map((f) => (f.id === id ? { ...f, [campo]: v } : f)))
  const cargar = (p) => { setModo('escalon'); setA(p.a); setB(p.b); setFilas(filasDe(p)); setMitad('mitad'); setReproduce(false) }
  const cargarPdf = (p) => {
    setModo('expr'); setA(p.a); setB(p.b); setFTxt(p.f); setParam(p.param); setMitad('prom'); setReproduce(false)
    setRef({ txt: p.ref, key: `${p.a}|${p.b}|${p.f}` })
  }
  const play = () => {
    if (activo) { setReproduce(false); return }
    if (n >= NSLIDER) setN(1)
    setReproduce(true)
  }

  const ok = def && !def.error && coef
  const N = Math.min(n, NMAX)

  const grafica = useMemo(() => (ok ? construirGrafica(def, coef, N, periodos) : { curves: [] }), [ok, def, coef, N, periodos])
  const err = ok ? errorRMS(def, coef, N) : 0
  const sim = ok ? simetria(coef, N) : null
  const serie = ok ? textoSerie(def, coef, N) : ''
  const nzTotal = ok ? terminosNoNulos(coef, N) : 0
  const refAct = modo === 'expr' && ref.key === `${a}|${b}|${fTxt}` ? ref.txt : ''

  const resultado = def?.error
    ? { error: def.error }
    : ok
      ? {
          label: `Coeficiente ${mitad === 'mitad' ? 'a₀ (la serie usa a₀/2)' : 'a₀ (promedio de f)'}`,
          cards: [
            { label: mitad === 'mitad' ? 'a₀ = (2/T)∫ f(x) dx' : 'a₀ = (1/T)∫ f(x) dx', value: fmtNum(coef.a0) },
            { label: 'a₁', value: fmtNum(coef.an[1]) },
            { label: 'b₁', value: fmtNum(coef.bn[1]) },
            { label: `Error RMS con n = ${N}`, value: fmtNum(err, 4) },
            { label: 'Términos distintos de cero', value: String(nzTotal) },
          ],
        }
      : null

  const copiar = async () => {
    try { await navigator.clipboard.writeText(serie); setMsg('Serie copiada') } catch { setMsg('No se pudo copiar') }
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setMsg(''), 2200)
  }

  const filasTabla = ok ? Array.from({ length: verTodos ? N : Math.min(N, 10) }, (_, i) => i + 1) : []
  const nd = Math.min(Math.max(1, Math.round(Number(detalleN)) || 1), NMAX)

  return (
    <Screen title="Series de Fourier" onBack={onBack} wide>
      <div className="calc-grid">
        <form className="panel" onSubmit={(e) => e.preventDefault()} noValidate>
          <Step n="1" title="Función">
            <Tiles label="Tipo de función" value={modo} onChange={(v) => { setModo(v); setReproduce(false) }} options={[
              { value: 'expr', sym: 'f(x)', title: 'Función general', desc: 'Escribe f(x), p. ej. x^2 o (pi - x)*sin(x)' },
              { value: 'escalon', sym: '▁▔', title: 'Escalonada', desc: 'Tramos con valor constante' },
            ]} />
            <p className="step-note" style={{ marginTop: 18 }}>
              {modo === 'expr'
                ? 'Escribe f(x) y el intervalo (a, b); la función se repite con periodo T = b − a. Usa x, pi, e, sin(), cos(), exp() y * para multiplicar (a*x).'
                : 'Define el periodo [inicio, fin) y el valor constante de cada tramo. Puedes escribir π como pi y usar fracciones (pi/2, 3pi/4). Lo que no cubran los tramos vale 0.'}
            </p>
            <div className="field-row">
              <Field label={modo === 'expr' ? 'Inicio del intervalo' : 'Inicio del periodo'} adorn={modo === 'expr' ? 'x₀' : 'a'}>
                <input className="field-input" type="text" value={a} onChange={(e) => setA(e.target.value)} placeholder="-pi" />
              </Field>
              <Field label={modo === 'expr' ? 'Fin del intervalo' : 'Fin del periodo'} adorn={modo === 'expr' ? 'x₁' : 'b'}>
                <input className="field-input" type="text" value={b} onChange={(e) => setB(e.target.value)} placeholder="pi" />
              </Field>
            </div>
            {modo === 'expr' && (
              <>
                <div style={{ marginTop: 18 }}>
                  <Field label="Función f(x)" adorn="f(x)=">
                    <input className="field-input" type="text" value={fTxt} onChange={(e) => setFTxt(e.target.value)} placeholder="x^2" spellCheck={false} />
                  </Field>
                </div>
                <div style={{ marginTop: 18, maxWidth: 240 }}>
                  <Field label="Parámetro a (si f lo usa)" adorn="a">
                    <input className="field-input" type="text" value={param} onChange={(e) => setParam(e.target.value)} placeholder="1" />
                  </Field>
                </div>
                <p className="step-note" style={{ margin: '18px 0 8px' }}>Ejercicios de la Actividad 4.3:</p>
                <div className="chips" style={{ margin: 0 }}>
                  {PDF_PRESETS.map((p) => (
                    <button key={p.titulo} type="button" className="chip chip-btn" onClick={() => cargarPdf(p)}>{p.titulo}</button>
                  ))}
                </div>
              </>
            )}
            {modo === 'escalon' && <>
            <div className="rows" style={{ marginTop: 18 }}>
              {filas.map((f, i) => (
                <div key={f.id} className="row-item">
                  <Field label="Desde" adorn={null}>
                    <input className="field-input" type="text" value={f.x1} onChange={(e) => cambiarFila(f.id, 'x1', e.target.value)} placeholder="0" aria-label={`Tramo ${i + 1}, desde`} />
                  </Field>
                  <Field label="Hasta" adorn={null}>
                    <input className="field-input" type="text" value={f.x2} onChange={(e) => cambiarFila(f.id, 'x2', e.target.value)} placeholder="pi" aria-label={`Tramo ${i + 1}, hasta`} />
                  </Field>
                  <Field label="Valor" adorn={null}>
                    <input className="field-input" type="text" value={f.c} onChange={(e) => cambiarFila(f.id, 'c', e.target.value)} placeholder="1" aria-label={`Tramo ${i + 1}, valor`} />
                  </Field>
                  <button type="button" className="icon-btn" aria-label={`Quitar el tramo ${i + 1}`}
                    onClick={() => setFilas((fs) => fs.filter((x) => x.id !== f.id))} disabled={filas.length <= 1}>×</button>
                </div>
              ))}
            </div>
            <button type="button" className="btn btn-glass btn-add" onClick={() => setFilas((fs) => [...fs, nuevaFila()])} disabled={filas.length >= 12}>
              + Agregar tramo
            </button>
            <p className="step-note" style={{ margin: '18px 0 8px' }}>O carga un ejemplo:</p>
            <div className="chips" style={{ margin: 0 }}>
              {PRESETS.map((p) => (
                <button key={p.titulo} type="button" className="chip chip-btn" onClick={() => cargar(p)}>{p.titulo}</button>
              ))}
            </div>
            </>}
          </Step>

          <Step n="2" title="Gráfica y serie">
            <div className="range-row">
              <div>
                <label className="field-label" htmlFor="rango-n">Número de términos n</label>
                <input id="rango-n" className="range" type="range" min="1" max={NSLIDER} step="1" value={Math.min(n, NSLIDER)}
                  onChange={(e) => { setReproduce(false); setNum(e.target.value) }} />
              </div>
              <Field label="n" adorn={null}>
                <input className="field-input" type="number" min="1" max={NMAX} step="1" inputMode="numeric" value={n}
                  onChange={(e) => { setReproduce(false); setNum(e.target.value) }} />
              </Field>
            </div>
            <button type="button" className="btn btn-glass btn-play" onClick={play} style={{ marginTop: 6 }}>
              {activo ? '❚❚ Pausar' : '▶ Animar n (1 → 100)'}
            </button>
            <p className="step-note" style={{ margin: '20px 0 10px' }}>Convención de a₀</p>
            <Tiles label="Convención de a₀" value={mitad} onChange={setMitad} options={[
              { value: 'mitad', sym: 'a₀/2', title: 'Estándar', desc: 'a₀ = (2/T)∫f, la serie empieza con a₀/2' },
              { value: 'prom', sym: 'a₀', title: 'Promedio', desc: 'a₀ = (1/T)∫f, la serie empieza con a₀' },
            ]} />
            <p className="step-note" style={{ margin: '20px 0 10px' }}>Periodos a mostrar</p>
            <Tiles label="Periodos a mostrar" value={periodos} onChange={setPeriodos} options={[
              { value: 1, title: '1 periodo' },
              { value: 3, title: '3 periodos' },
            ]} />
          </Step>
        </form>

        <div className="stage">
          <Stage resultado={resultado}>
            <XYChart
              curves={grafica.curves}
              xLabel="x"
              yLabel="f(x)"
              height={0.5}
              label={`Función f(x) (dorado) y suma parcial de Fourier con n = ${N} (verde).`}
            />
            {ok && (
              <p className="block-note" style={{ margin: '12px 4px 0' }}>
                <b style={{ color: '#ffd98f' }}>Dorado</b>: la función f(x) · <b style={{ color: '#7ee8d6' }}>Verde</b>: serie de Fourier con n = {N}
              </p>
            )}
          </Stage>

          {ok && (
            <div className="stage-extra stage-inner" key={`${a}|${b}|${mitad}`}>
              <section className="block stagger" style={{ '--i': 0 }}>
                <h3 className="block-title">Coeficientes de Fourier</h3>
                <p className="block-note">
                  Periodo T = b − a = <b>{fmtPi(def.T)}</b>, semiperiodo L = T/2 = <b>{fmtPi(def.L)}</b> y ω = 2π/T = <b>{fmtPi(def.w)}</b>.
                  {def.modo === 'expr'
                    ? 'Las integrales se calculan numéricamente (regla de Simpson, 8000 subintervalos).'
                    : 'Como f es constante en cada tramo, las integrales se resuelven exactas.'}
                </p>
                <div className="formula-list">
                  {def.modo === 'expr' ? (
                    <p className="formula">
                      a₀ = ({mitad === 'mitad' ? '2' : '1'}/T) ∫ f(x) dx = <b className="highlight">{menos(fmtNum(coef.a0))}</b>
                    </p>
                  ) : (
                  <p className="formula">
                    a₀ = ({mitad === 'mitad' ? '2' : '1'}/T) ∫ f(x) dx = ({mitad === 'mitad' ? '2' : '1'}/{fmtPi(def.T)})
                    [ {def.tramos.map((t) => `${menos(fmtNum(t.c))}·(${fmtPi(t.x2)} − ${menos(fmtPi(t.x1)).replace(/^(.*)$/, (m) => (m.startsWith('−') ? `(${m})` : m))})`).join(' + ')} ]
                    {' '}= <b className="highlight">{menos(fmtNum(coef.a0))}</b>
                  </p>
                  )}
                  <p className="formula">aₙ = (2/T) ∫ f(x) cos(nωx) dx{def.modo === 'expr' ? '' : ' = (1/nπ) Σ c·[ sen(nωx₂) − sen(nωx₁) ]'}</p>
                  <p className="formula">bₙ = (2/T) ∫ f(x) sen(nωx) dx{def.modo === 'expr' ? '' : ' = (1/nπ) Σ c·[ cos(nωx₁) − cos(nωx₂) ]'}</p>
                </div>

                <div className="table-wrap" style={{ marginTop: 16 }}>
                  <table className="table table-compact tabla-coef">
                    <thead><tr><th>n</th><th>aₙ</th><th>bₙ</th></tr></thead>
                    <tbody>
                      <tr><td>0 (a₀)</td><td colSpan={2}>{menos(fmtNum(coef.a0))}</td></tr>
                      {filasTabla.map((k) => (
                        <tr key={k}><td>{k}</td><td>{menos(fmtNum(coef.an[k]))}</td><td>{menos(fmtNum(coef.bn[k]))}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {N > 10 && (
                  <button type="button" className="btn btn-glass" style={{ marginTop: 12 }} onClick={() => setVerTodos((v) => !v)}>
                    {verTodos ? 'Ver solo los primeros 10' : `Ver los ${N} coeficientes`}
                  </button>
                )}

                {def.modo !== 'expr' && <details style={{ marginTop: 18 }}>
                  <summary className="block-note" style={{ cursor: 'pointer', margin: 0 }}>Ver el desarrollo de un coeficiente</summary>
                  <div style={{ marginTop: 14, maxWidth: 220 }}>
                    <Field label="n" adorn={null}>
                      <input className="field-input" type="number" min="1" max={NMAX} step="1" inputMode="numeric" value={detalleN}
                        onChange={(e) => setDetalleN(e.target.value)} />
                    </Field>
                  </div>
                  <div className="formula-list" style={{ marginTop: 12 }}>
                    <p className="formula">
                      a{nd} = (1/{nd === 1 ? '' : nd}π) [ {def.tramos.map((t) => `${menos(fmtNum(t.c))}·(sen(${fmtNum(termino(nd, def.w, t.x2))}) − sen(${fmtNum(termino(nd, def.w, t.x1))}))`.replace(/−\s*-/g, '− −')).join(' + ')} ]
                      {' '}= <b className="highlight">{menos(fmtNum(coef.an[nd]))}</b>
                    </p>
                    <p className="formula">
                      b{nd} = (1/{nd === 1 ? '' : nd}π) [ {def.tramos.map((t) => `${menos(fmtNum(t.c))}·(cos(${fmtNum(termino(nd, def.w, t.x1))}) − cos(${fmtNum(termino(nd, def.w, t.x2))}))`).join(' + ')} ]
                      {' '}= <b className="highlight">{menos(fmtNum(coef.bn[nd]))}</b>
                    </p>
                  </div>
                </details>}

                {(sim.anCero || sim.bnCero) && (
                  <p className="block-note note-ok" style={{ margin: '16px 0 0' }}>
                    {sim.anCero && sim.bnCero
                      ? 'Todos los aₙ y bₙ salen 0: la función es constante, solo queda a₀.'
                      : sim.anCero
                        ? 'Todos los aₙ son 0: f es una función impar (simétrica respecto al origen), la serie solo tiene senos.'
                        : 'Todos los bₙ son 0: f es una función par (simétrica respecto al eje y), la serie solo tiene cosenos.'}
                  </p>
                )}
              </section>

              <section className="block stagger" style={{ '--i': 1 }}>
                <h3 className="block-title">Serie de Fourier</h3>
                <p className="block-note">
                  f(x) ≈ {mitad === 'mitad' ? 'a₀/2' : 'a₀'} + Σ [ aₙ cos(nωx) + bₙ sen(nωx) ], con ω = {fmtPi(def.w)}. Con los coeficientes obtenidos y n = {N}:
                </p>
                <p className="serie-box">{serie}</p>
                {refAct && (
                  <>
                    <p className="block-note" style={{ margin: '14px 0 6px' }}>Serie exacta de la Actividad 4.3 (desarrollo analítico):</p>
                    <p className="serie-box">{refAct}</p>
                  </>
                )}
                <div className="export-bar" style={{ marginTop: 12 }}>
                  <button type="button" className="btn-mini" onClick={copiar}>Copiar serie</button>
                  <span className="export-msg" role="status">{msg}</span>
                </div>
              </section>

              <section className="block stagger" style={{ '--i': 2 }}>
                <h3 className="block-title">Qué observar</h3>
                <dl className="facts">
                  <div><dt>Convergencia</dt><dd>
                    La serie converge a f en los puntos de continuidad y, en cada salto, al promedio de los valores a ambos lados. Error RMS con n = {N}: <b>{fmtNum(err, 4)}</b>.
                  </dd></div>
                  <div><dt>Gibbs</dt><dd>
                    Junto a cada salto la suma parcial se pasa de f en aproximadamente 9 % del tamaño del salto, sin importar qué tan grande sea n: el pico se hace más angosto pero no desaparece.
                  </dd></div>
                </dl>
              </section>
            </div>
          )}
        </div>
      </div>
    </Screen>
  )
}
