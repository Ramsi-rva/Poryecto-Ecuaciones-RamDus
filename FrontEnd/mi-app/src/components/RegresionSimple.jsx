// ─────────────────────────────────────────────────────────────
// RegresionSimple.jsx — Regresión lineal simple con gráficas:
// recta de mínimos cuadrados, r, R², prueba t de la pendiente,
// tabla ANOVA, predicción con intervalos y análisis de residuos.
// ─────────────────────────────────────────────────────────────

import { useState, useMemo } from 'react'
import './Calculadora.css'
import Screen from './Screen'
import XYChart from './XYChart'
import { Field, Switch, Step, Stage } from './ui'
import { parseProb } from '../utils/distributions'
import { simpleRegression, predictSimple, inverseSimple, parseTable } from '../utils/regression'

const mkFmt = (dec) => (v, d = dec) => (Number.isFinite(v) ? Number(v).toFixed(d) : '∞')
const num = (v) => (Number.isFinite(v) ? Number(v.toPrecision(6)).toString() : '∞')
const signo = (v) => (v < 0 ? '−' : '+')

const EJEMPLOS = [
  {
    titulo: 'Botes: capacidad y precio',
    texto: 'Capacidad\tPrecio\n4\t1595\n4\t1399\n4\t1890\n3\t795\n2.5\t600\n4\t1995\n3\t1205\n2\t583\n3\t1048',
    x0: '3', y0: '', ojo: '2 500 4 1700',
  },
  {
    titulo: 'Restaurante: publicidad e ingresos',
    texto: 'Publicidad\tIngresos\n1\t19\n2\t32\n4\t44\n6\t40\n10\t52\n14\t53\n20\t54',
    x0: '12', y0: '', ojo: '',
  },
  {
    titulo: 'Calibración: presión y lectura',
    texto: 'Presión\tLectura\n10\t13\n10\t18\n10\t16\n10\t15\n10\t20\n50\t86\n50\t90\n50\t88\n50\t88\n50\t92',
    x0: '', y0: '54', ojo: '',
  },
  {
    titulo: 'ADR: ROE y relación P/G',
    texto: 'ROE\tP/G\n6.43\t36.88\n13.49\t27.03\n14.04\t10.83\n20.67\t5.15\n22.74\t13.35\n46.23\t95.59\n28.9\t54.85\n54.01\t189.21\n28.02\t75.86\n27.04\t13.17',
    x0: '', y0: '', ojo: '',
  },
]

function fuerza(r) {
  const a = Math.abs(r)
  const f = a >= 0.9 ? 'muy fuerte' : a >= 0.7 ? 'fuerte' : a >= 0.4 ? 'moderada' : a >= 0.2 ? 'débil' : 'casi nula'
  return `${f} ${r > 0 ? 'positiva' : r < 0 ? 'negativa' : ''}`.trim()
}

function calcular(texto, alphaP, x0txt, y0txt, ojoTxt) {
  if (isNaN(alphaP)) return { error: 'Ingresa un nivel de significancia α válido (0.05 o 5).' }
  const tabla = parseTable(texto)
  if (tabla.error) return { error: tabla.error }
  if (tabla.rows.length === 0) return { error: 'Pega o escribe tus datos: un par X Y por línea.' }
  if (tabla.rows[0].length !== 2) return { error: `Necesitas exactamente 2 columnas (X y Y) y tienes ${tabla.rows[0].length}. Para varias variables usa Regresión múltiple.` }
  const x = tabla.rows.map((r) => r[0])
  const y = tabla.rows.map((r) => r[1])
  const reg = simpleRegression(x, y, alphaP)
  if (reg.error) return { error: reg.error }
  const nombres = tabla.headers && tabla.headers.length === 2 ? tabla.headers : ['X', 'Y']

  let pred = null
  if (x0txt.trim() !== '') {
    const x0 = Number(x0txt)
    if (!Number.isFinite(x0)) return { error: 'El valor de X para predecir debe ser un número.' }
    pred = { x0, ...predictSimple(reg, x0) }
  }

  let inversa = null
  if (y0txt.trim() !== '') {
    const y0 = Number(y0txt)
    if (!Number.isFinite(y0)) return { error: 'El valor de Y para estimar X debe ser un número.' }
    inversa = { y0, x: inverseSimple(reg, y0) }
  }

  // Recta "a ojo" por dos puntos (x₁ y₁ x₂ y₂)
  let ojo = null
  if (ojoTxt.trim() !== '') {
    const v = ojoTxt.trim().split(/[\s,;]+/).map(Number)
    if (v.length !== 4 || v.some((a) => !Number.isFinite(a)) || v[0] === v[2]) {
      return { error: 'La recta a ojo necesita 4 números: x₁ y₁ x₂ y₂ (con x₁ distinta de x₂).' }
    }
    const m = (v[3] - v[1]) / (v[2] - v[0])
    const c = v[1] - m * v[0]
    const sse = reg.x.reduce((a, xv, i) => a + (reg.y[i] - (c + m * xv)) ** 2, 0)
    ojo = { m, c, sse, pts: v }
  }

  // Curvas: recta, banda de confianza de la media y límites de predicción
  const xmin = Math.min(...x)
  const xmax = Math.max(...x)
  const pad = (xmax - xmin) * 0.04
  const lo = xmin - pad
  const hi = xmax + pad
  const recta = []
  const ciUp = []
  const ciLo = []
  const piUp = []
  const piLo = []
  for (let i = 0; i <= 40; i++) {
    const xv = lo + ((hi - lo) * i) / 40
    const p = predictSimple(reg, xv)
    recta.push([xv, p.yh])
    ciUp.push([xv, p.ci[1]]); ciLo.push([xv, p.ci[0]])
    piUp.push([xv, p.pi[1]]); piLo.push([xv, p.pi[0]])
  }
  return { reg, nombres, pred, inversa, ojo, curvas: { recta, ciUp, ciLo, piUp, piLo }, n: x.length }
}

export default function RegresionSimple({ onBack }) {
  const [texto, setTexto] = useState('')
  const [alpha, setAlpha] = useState('0.05')
  const [x0, setX0] = useState('')
  const [y0, setY0] = useState('')
  const [ojoTxt, setOjoTxt] = useState('')
  const [dec, setDec] = useState('4')
  const [bandas, setBandas] = useState(true)
  const [tocado, setTocado] = useState(false)

  const alphaP = parseProb(alpha)
  const calc = useMemo(() => calcular(texto, alphaP, x0, y0, ojoTxt), [texto, alphaP, x0, y0, ojoTxt])
  const decN = Math.min(8, Math.max(0, Number.isInteger(Number(dec)) && dec !== '' ? Number(dec) : 4))
  const fmt = mkFmt(decN)
  const fmtP = (p) => (p < 0.0001 ? '< 0.0001' : fmt(p, Math.max(4, decN)))
  const reg = calc.reg

  let resultado = null
  if (reg) {
    const [nx, ny] = calc.nombres
    resultado = {
      label: `Regresión lineal simple  ·  n = ${reg.n}  ·  ${ny} en función de ${nx}`,
      cards: [
        { label: 'Recta de regresión ŷ = b₀ + b₁x', value: `ŷ = ${fmt(reg.b0)} ${signo(reg.b1)} ${fmt(Math.abs(reg.b1))}x` },
        { label: 'Coeficiente de correlación r', value: fmt(reg.r) },
        { label: 'Coeficiente de determinación R²', value: fmt(reg.r2) },
        { label: 'Pendiente b₁', value: fmt(reg.b1) },
        { label: 'Intercepto b₀', value: fmt(reg.b0) },
        { label: 'R² ajustada', value: fmt(reg.r2adj) },
        { label: 'Error típico', value: fmt(reg.s) },
        { label: 'F calculada', value: fmt(reg.F) },
        { label: 'Valor p', value: fmtP(reg.pF) },
      ],
    }
  } else if (tocado && calc.error) {
    resultado = { error: calc.error }
  }

  const puntos = reg ? reg.x.map((xv, i) => ({ x: xv, y: reg.y[i], tip: `${calc.nombres[0]} = ${num(xv)} · ${calc.nombres[1]} = ${num(reg.y[i])}` })) : []
  const c = calc.curvas
  const o = calc.ojo
  const xMin = reg ? Math.min(...reg.x) : 0
  const xMax = reg ? Math.max(...reg.x) : 1
  const grafica = reg ? {
    curves: [
      { pts: c.recta },
      ...(bandas ? [
        { pts: c.piUp, dash: '7 6', color: 'rgba(202,189,253,0.75)', width: 1.8 },
        { pts: c.piLo, dash: '7 6', color: 'rgba(202,189,253,0.75)', width: 1.8 },
      ] : []),
      ...(o ? [{ pts: [[xMin, o.c + o.m * xMin], [xMax, o.c + o.m * xMax]], dash: '3 6', color: '#ff9fae', width: 2.4 }] : []),
    ],
    bands: bandas ? [{ upper: c.ciUp, lower: c.ciLo }] : [],
    markers: [
      ...(calc.pred ? [{ x: calc.pred.x0, y: calc.pred.yh, label: `ŷ = ${fmt(calc.pred.yh, 2)}`, color: '#8be9c3' }] : []),
      ...(calc.inversa ? [{ x: calc.inversa.x, y: calc.inversa.y0, label: `x̂ = ${fmt(calc.inversa.x, 2)}`, color: '#8be9c3' }] : []),
    ],
  } : { curves: [], bands: [], markers: [] }

  const residuos = reg ? reg.x.map((xv, i) => ({ x: xv, y: reg.resid[i], tip: `${calc.nombres[0]} = ${num(xv)} · residuo = ${fmt(reg.resid[i], 3)}` })) : []

  const alphaHint = !isNaN(alphaP) ? `Se interpreta como ${(alphaP * 100).toFixed(2)} %` : 'Acepta 0.05 o 5 (porcentaje)'
  const rechaza = reg ? reg.F > reg.fCrit : false
  const [nx, ny] = calc.nombres || ['X', 'Y']
  const sumaCol = (f) => (reg ? reg.x.reduce((a, xv, i) => a + f(xv, reg.y[i], i), 0) : 0)

  return (
    <Screen title="Regresión simple" onBack={onBack} wide>
      <div className="calc-grid">
        <form className="panel" onSubmit={(e) => { e.preventDefault(); setTocado(true) }} noValidate>
          <Step n="1" title="Datos (X y Y)">
            <p className="step-note">
              Un par por línea: primero X (explicativa) y luego Y (respuesta), separados por espacio, coma o tab.
              Puedes pegar dos columnas desde Excel. Si la primera línea son nombres, se usan en las gráficas.
            </p>
            <Field label="Pares X  Y" adorn={null}>
              <textarea className="field-input field-textarea" rows={8} value={texto}
                onChange={(e) => setTexto(e.target.value)}
                placeholder={'Horas   Nota\n1   52\n2   55\n3   61'} />
            </Field>
            <p className="step-note" style={{ margin: '14px 0 8px' }}>O carga un ejemplo:</p>
            <div className="chips" style={{ margin: 0 }}>
              {EJEMPLOS.map((e) => (
                <button key={e.titulo} type="button" className="chip chip-btn" onClick={() => {
                  setTexto(e.texto); setX0(e.x0); setY0(e.y0); setOjoTxt(e.ojo); setAlpha('0.05'); setTocado(true)
                }}>{e.titulo}</button>
              ))}
            </div>
          </Step>

          <Step n="2" title="Análisis">
            <div className="field-row">
              <Field label="Nivel de significancia" adorn="α" hint={alphaHint}>
                <input className="field-input" type="number" step="any" inputMode="decimal"
                  value={alpha} onChange={(e) => setAlpha(e.target.value)} placeholder="0.05" />
              </Field>
              <Field label="Decimales" adorn="dec" hint="Para mostrar los resultados">
                <input className="field-input" type="number" min="0" max="8" step="1" inputMode="numeric"
                  value={dec} onChange={(e) => setDec(e.target.value)} placeholder="4" />
              </Field>
            </div>
            <div className="field-row">
              <Field label="Estimar Y cuando X =" adorn="x₀" hint="Opcional">
                <input className="field-input" type="number" step="any" inputMode="decimal"
                  value={x0} onChange={(e) => setX0(e.target.value)} placeholder="Ej. 9" />
              </Field>
              <Field label="Estimar X cuando Y =" adorn="y₀" hint="Opcional: x̂ = (y₀ − b₀) / b₁">
                <input className="field-input" type="number" step="any" inputMode="decimal"
                  value={y0} onChange={(e) => setY0(e.target.value)} placeholder="Ej. 60" />
              </Field>
            </div>
            <Field label="Recta a ojo: dos puntos x₁ y₁ x₂ y₂" adorn={null} hint="Opcional: se dibuja punteada para compararla con la de mínimos cuadrados">
              <input className="field-input" type="text" value={ojoTxt}
                onChange={(e) => setOjoTxt(e.target.value)} placeholder="Ej. 2 500 4 1700" />
            </Field>
            <Switch checked={bandas} onChange={setBandas} label="Mostrar bandas de confianza y de predicción" />
          </Step>

          <div className="actions">
            <button type="submit" className="btn btn-primary">Calcular</button>
            <button type="button" className="btn btn-glass"
              onClick={() => { setTexto(''); setX0(''); setY0(''); setOjoTxt(''); setAlpha('0.05'); setTocado(false) }}>Limpiar</button>
          </div>
        </form>

        <div className="stage">
          <Stage resultado={resultado}>
            <XYChart
              points={puntos}
              curves={grafica.curves}
              bands={grafica.bands}
              markers={grafica.markers}
              xLabel={nx}
              yLabel={ny}
              label={`Diagrama de dispersión con la recta de regresión. ${resultado && !resultado.error ? resultado.label : ''}`}
            />
          </Stage>

          {reg && (
            <div className="stage-inner stage-extra" key={`${reg.b1}-${alphaP}-${reg.n}-${decN}`}>
              {/* Diagrama de dispersión: lectura */}
              <section className="block stagger" style={{ '--i': 0 }}>
                <h3 className="block-title">¿Qué indica el diagrama?</h3>
                <dl className="facts">
                  <div><dt>Relación</dt><dd>
                    {Math.abs(reg.r) < 0.2
                      ? `Casi no hay relación lineal entre ${nx} y ${ny}.`
                      : `Relación lineal ${fuerza(reg.r)}: ${reg.r > 0 ? `a mayor ${nx}, mayor ${ny}` : `a mayor ${nx}, menor ${ny}`}. Los puntos ${Math.abs(reg.r) >= 0.7 ? 'siguen de cerca' : 'siguen de forma aproximada'} una recta.`}
                  </dd></div>
                  {o && (
                    <div><dt>Recta a ojo</dt><dd>
                      ŷ = {fmt(o.c)} {signo(o.m)} {fmt(Math.abs(o.m))}x (por ({o.pts[0]}, {o.pts[1]}) y ({o.pts[2]}, {o.pts[3]})).
                      Suma de cuadrados del error: <b>{fmt(o.sse)}</b> contra <b>{fmt(reg.sse)}</b> de mínimos cuadrados
                      {o.sse >= reg.sse - 1e-9 ? ' (la de mínimos cuadrados siempre es la menor).' : '.'}
                    </dd></div>
                  )}
                </dl>
              </section>

              {/* Tabla de cálculo */}
              <section className="stagger" style={{ '--i': 1 }}>
                <h3 className="block-title">Tabla de cálculo</h3>
                <div className="table-wrap">
                  <table className="table table-compact">
                    <thead>
                      <tr>
                        <th>#</th><th>X</th><th>Y</th><th>Xᵢ − x̄</th><th>Yᵢ − ȳ</th><th>Multiplicación</th>
                        <th>(Xᵢ − x̄)²</th><th>ŷ</th><th>(ŷ − ȳ)²</th><th>(Yᵢ − ȳ)²</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reg.x.map((xv, i) => {
                        const dx = xv - reg.xb
                        const dy = reg.y[i] - reg.yb
                        return (
                          <tr key={i}>
                            <td>{i + 1}</td><td>{num(xv)}</td><td>{num(reg.y[i])}</td>
                            <td>{fmt(dx)}</td><td>{fmt(dy)}</td><td>{fmt(dx * dy)}</td><td>{fmt(dx * dx)}</td>
                            <td>{fmt(reg.fitted[i])}</td><td>{fmt((reg.fitted[i] - reg.yb) ** 2)}</td><td>{fmt(dy * dy)}</td>
                          </tr>
                        )
                      })}
                      <tr className="row-total">
                        <td>Prom.</td><td><b>x̄ = {fmt(reg.xb)}</b></td><td><b>ȳ = {fmt(reg.yb)}</b></td><td /><td />
                        <td><b>Σ = {fmt(reg.Sxy)}</b></td><td><b>Σ = {fmt(reg.Sxx)}</b></td><td />
                        <td><b>Σ = {fmt(sumaCol((_, __, i) => (reg.fitted[i] - reg.yb) ** 2))}</b></td>
                        <td><b>Σ = {fmt(reg.Syy)}</b></td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Ecuación */}
              <section className="block stagger" style={{ '--i': 2 }}>
                <h3 className="block-title">Ecuación de regresión estimada</h3>
                <div className="formula-list">
                  <p className="formula">b₁ = Σ(Xᵢ − x̄)(Yᵢ − ȳ) / Σ(Xᵢ − x̄)² = {fmt(reg.Sxy)} / {fmt(reg.Sxx)} = <b className="highlight">{fmt(reg.b1)}</b></p>
                  <p className="formula">b₀ = ȳ − b₁x̄ = {fmt(reg.yb)} − ({fmt(reg.b1)})({fmt(reg.xb)}) = <b className="highlight">{fmt(reg.b0)}</b></p>
                  <p className="formula">ŷ = {fmt(reg.b0)} {signo(reg.b1)} {fmt(Math.abs(reg.b1))}x</p>
                  <p className="formula">r² = Σ(ŷ − ȳ)² / Σ(Yᵢ − ȳ)² = {fmt(reg.ssr)} / {fmt(reg.sst)} = <b className="highlight">{fmt(reg.r2)}</b></p>
                  <p className="formula">r = √r² = <b className="highlight">{fmt(reg.r)}</b>{reg.b1 < 0 ? ' (con signo negativo, igual que la pendiente)' : ''}</p>
                </div>
                <dl className="facts" style={{ marginTop: 6 }}>
                  <div><dt>Pendiente</dt><dd>Por cada unidad adicional de {nx}, {ny} estimada {reg.b1 >= 0 ? 'aumenta' : 'disminuye'} en <b>{fmt(Math.abs(reg.b1))}</b>.</dd></div>
                  <div><dt>R²</dt><dd><b>{fmt(reg.r2 * 100, 2)} %</b> de la variación de {ny} se explica por {nx}.</dd></div>
                </dl>
              </section>

              {/* Prueba F de linealidad */}
              <section className="block stagger" style={{ '--i': 3 }}>
                <h3 className="block-title">Prueba F de linealidad (significancia de la regresión)</h3>
                <dl className="facts">
                  <div><dt>H₀</dt><dd>β₁ = 0 (no hay relación lineal entre X y Y)</dd></div>
                  <div><dt>Hₐ</dt><dd>β₁ ≠ 0 (sí hay relación lineal)</dd></div>
                  <div><dt>Significancia</dt><dd>α = {fmt(alphaP, 4)}</dd></div>
                </dl>
                <div className="table-wrap" style={{ margin: '16px 0' }}>
                  <table className="table table-compact">
                    <thead><tr><th>Fuente de variación</th><th>gl</th><th>Suma de cuadrados</th><th>Cuadrado medio</th><th>F</th></tr></thead>
                    <tbody>
                      <tr><td>Regresión</td><td>1</td><td>{fmt(reg.ssr)}</td><td>{fmt(reg.ssr)}</td><td>{fmt(reg.F)}</td></tr>
                      <tr><td>Error (residuos)</td><td>{reg.dfE}</td><td>{fmt(reg.sse)}</td><td>{fmt(reg.mse)}</td><td /></tr>
                      <tr><td>Total</td><td>{reg.n - 1}</td><td>{fmt(reg.sst)}</td><td /><td /></tr>
                    </tbody>
                  </table>
                </div>
                <dl className="facts">
                  <div><dt>F calculada</dt><dd>F = CMR / CME = <b>{fmt(reg.F)}</b></dd></div>
                  <div><dt>F crítica</dt><dd>F<sub>α</sub> = F({fmt(alphaP, 4)}; 1, {reg.dfE}) = <b>{fmt(reg.fCrit)}</b></dd></div>
                  <div><dt>Valor p</dt><dd><b>{fmtP(reg.pF)}</b></dd></div>
                  <div><dt>Regla</dt><dd>Se rechaza H₀ si F calculada &gt; F crítica (equivale a valor p &lt; α).</dd></div>
                  <div>
                    <dt>Decisión</dt>
                    <dd>
                      Como F calculada ({fmt(reg.F, 2)}) {rechaza ? '>' : '≤'} F crítica ({fmt(reg.fCrit, 2)}),{' '}
                      <b className={rechaza ? 'tag-reject' : 'tag-keep'}>{rechaza ? 'se rechaza H₀' : 'no se rechaza H₀'}</b>.
                    </dd>
                  </div>
                  <div>
                    <dt>Conclusión</dt>
                    <dd>
                      {rechaza
                        ? `Sí existe una relación lineal significativa entre ${nx} y ${ny} (α = ${fmt(alphaP, 4)}).`
                        : `No hay evidencia suficiente de una relación lineal entre ${nx} y ${ny} (α = ${fmt(alphaP, 4)}).`}
                    </dd>
                  </div>
                </dl>
                <p className="block-note" style={{ margin: '14px 0 0' }}>
                  Equivale a la prueba t de la pendiente: t = b₁ / error típico(b₁) = {fmt(reg.tB1)}, y t² = {fmt(reg.tB1 ** 2)} = F.
                </p>
              </section>

              {/* Resumen tipo Excel */}
              <section className="stagger" style={{ '--i': 4 }}>
                <h3 className="block-title">Resumen de la regresión</h3>
                <div className="table-wrap">
                  <table className="table table-compact">
                    <thead><tr><th>Estadísticas de la regresión</th><th /></tr></thead>
                    <tbody>
                      <tr><td>Coeficiente de correlación múltiple</td><td>{fmt(reg.r)}</td></tr>
                      <tr><td>Coeficiente de determinación R²</td><td>{fmt(reg.r2)}</td></tr>
                      <tr><td>R² ajustado</td><td>{fmt(reg.r2adj)}</td></tr>
                      <tr><td>Error típico</td><td>{fmt(reg.s)}</td></tr>
                      <tr><td>Observaciones</td><td>{reg.n}</td></tr>
                    </tbody>
                  </table>
                </div>
                <div className="table-wrap" style={{ marginTop: 16 }}>
                  <table className="table table-compact">
                    <thead>
                      <tr><th>Coeficientes</th><th /><th>Error típico</th><th>Estadístico t</th><th>Probabilidad</th><th>Inferior {fmt((1 - alphaP) * 100, 0)} %</th><th>Superior {fmt((1 - alphaP) * 100, 0)} %</th></tr>
                    </thead>
                    <tbody>
                      <tr><td>Intercepción</td><td>{fmt(reg.b0)}</td><td>{fmt(reg.seB0)}</td><td>{fmt(reg.tB0)}</td><td>{fmtP(reg.pB0)}</td><td>{fmt(reg.ciB0[0])}</td><td>{fmt(reg.ciB0[1])}</td></tr>
                      <tr><td>Variable X 1</td><td>{fmt(reg.b1)}</td><td>{fmt(reg.seB1)}</td><td>{fmt(reg.tB1)}</td><td>{fmtP(reg.pB1)}</td><td>{fmt(reg.ciB1[0])}</td><td>{fmt(reg.ciB1[1])}</td></tr>
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Estimaciones */}
              {(calc.pred || calc.inversa) && (
                <section className="block stagger" style={{ '--i': 5 }}>
                  <h3 className="block-title">Estimaciones</h3>
                  <dl className="facts">
                    {calc.pred && (
                      <>
                        <div><dt>Estimar Y</dt><dd>Con X = {num(calc.pred.x0)}: ŷ = {fmt(reg.b0)} {signo(reg.b1)} {fmt(Math.abs(reg.b1))}({num(calc.pred.x0)}) = <b>{fmt(calc.pred.yh)}</b></dd></div>
                        <div><dt>IC de la media</dt><dd>({fmt(calc.pred.ci[0])}, {fmt(calc.pred.ci[1])}) para el promedio de Y cuando X = {num(calc.pred.x0)}</dd></div>
                        <div><dt>IC individual</dt><dd>({fmt(calc.pred.pi[0])}, {fmt(calc.pred.pi[1])}) para una observación nueva</dd></div>
                        {(calc.pred.x0 < xMin || calc.pred.x0 > xMax) && (
                          <div><dt>Ojo</dt><dd>x₀ está fuera del rango de tus datos ({num(xMin)} a {num(xMax)}): es una extrapolación y puede no ser confiable.</dd></div>
                        )}
                      </>
                    )}
                    {calc.inversa && (
                      <div><dt>Estimar X</dt><dd>Con Y = {num(calc.inversa.y0)}: x̂ = (y₀ − b₀) / b₁ = ({num(calc.inversa.y0)} − ({fmt(reg.b0)})) / {fmt(reg.b1)} = <b>{fmt(calc.inversa.x)}</b></dd></div>
                    )}
                  </dl>
                </section>
              )}

              {/* Residuos */}
              <section className="block stagger" style={{ '--i': 6 }}>
                <h3 className="block-title">Residuos</h3>
                <p className="block-note">
                  Residuo = y − ŷ. Si el modelo lineal es adecuado, los puntos se reparten al azar alrededor de 0, sin forma de curva ni embudo.
                </p>
                <XYChart points={residuos} hline={0} xLabel={nx} yLabel="Residuo" height={0.5}
                  label="Gráfica de residuos contra X" />
              </section>
            </div>
          )}
        </div>
      </div>
    </Screen>
  )
}
