// ─────────────────────────────────────────────────────────────
// RegresionMultiple.jsx — Regresión lineal múltiple (extra):
// coeficientes, R², R² ajustada, prueba F global, pruebas t por
// variable, tabla ANOVA, predicción y análisis de residuos.
// ─────────────────────────────────────────────────────────────

import { useState, useMemo } from 'react'
import './Calculadora.css'
import Screen from './Screen'
import XYChart from './XYChart'
import { Field, Step, Stage } from './ui'
import { parseProb } from '../utils/distributions'
import { multipleRegression, predictMultiple, parseTable } from '../utils/regression'

const fmt = (v, d = 4) => (Number.isFinite(v) ? Number(v).toFixed(d) : '∞')
const fmtP = (p) => (p < 0.0001 ? '< 0.0001' : fmt(p, 4))
const num = (v) => (Number.isFinite(v) ? Number(v.toPrecision(6)).toString() : '∞')
const MAX_VARS = 8

function ecuacion(nombres, beta, d = 3) {
  let s = `ŷ = ${beta[0].toFixed(d)}`
  nombres.forEach((n, i) => {
    s += ` ${beta[i + 1] < 0 ? '−' : '+'} ${Math.abs(beta[i + 1]).toFixed(d)}·${n}`
  })
  return s
}

function calcular(texto, alphaP, x0txt) {
  if (isNaN(alphaP)) return { error: 'Ingresa un nivel de significancia α válido (0.05 o 5).' }
  const tabla = parseTable(texto)
  if (tabla.error) return { error: tabla.error }
  if (tabla.rows.length === 0) return { error: 'Pega o escribe tus datos: una observación por línea.' }
  const w = tabla.rows[0].length
  if (w < 3) return { error: 'Necesitas al menos 3 columnas: dos o más variables X y, al final, la variable Y. Con una sola X usa Regresión simple.' }
  const k = w - 1
  if (k > MAX_VARS) return { error: `Máximo ${MAX_VARS} variables explicativas.` }
  const X = tabla.rows.map((r) => r.slice(0, k))
  const y = tabla.rows.map((r) => r[k])
  const reg = multipleRegression(X, y, alphaP)
  if (reg.error) return { error: reg.error }
  const nombres = tabla.headers && tabla.headers.length === w
    ? tabla.headers
    : [...Array.from({ length: k }, (_, i) => `X${i + 1}`), 'Y']

  let pred = null
  if (x0txt.trim() !== '') {
    const v = x0txt.trim().split(/[\s,;]+/).map(Number)
    if (v.length !== k || v.some((a) => !Number.isFinite(a))) {
      return { error: `Para predecir escribe ${k} valores numéricos (uno por variable X, en orden), separados por espacio o coma.` }
    }
    pred = { x0: v, ...predictMultiple(reg, v) }
  }
  return { reg, nombres, pred, k, X }
}

export default function RegresionMultiple({ onBack }) {
  const [texto, setTexto] = useState('')
  const [alpha, setAlpha] = useState('0.05')
  const [x0, setX0] = useState('')
  const [tocado, setTocado] = useState(false)

  const alphaP = parseProb(alpha)
  const calc = useMemo(() => calcular(texto, alphaP, x0), [texto, alphaP, x0])
  const reg = calc.reg

  let resultado = null
  if (reg) {
    const ny = calc.nombres[calc.k]
    resultado = {
      label: `Regresión lineal múltiple  ·  n = ${reg.n}  ·  ${calc.k} variables explicativas  ·  ${ny}`,
      cards: [
        { label: 'Coeficiente de determinación R²', value: fmt(reg.r2) },
        { label: 'R² ajustada', value: fmt(reg.r2adj) },
        { label: 'Estadístico F global', value: fmt(reg.F) },
        { label: 'Valor p de F', value: fmtP(reg.pF) },
        { label: 'Error estándar s', value: fmt(reg.s) },
        { label: 'Correlación múltiple R', value: fmt(reg.r) },
      ],
    }
  } else if (tocado && calc.error) {
    resultado = { error: calc.error }
  }

  const ny = calc.nombres ? calc.nombres[calc.k] : 'Y'
  const obsVsPred = reg
    ? reg.fitted.map((f, i) => ({ x: f, y: reg.y[i], tip: `ŷ = ${num(f)} · ${ny} = ${num(reg.y[i])}` }))
    : []
  const lo = reg ? Math.min(...reg.fitted, ...reg.y) : 0
  const hi = reg ? Math.max(...reg.fitted, ...reg.y) : 1
  const residuos = reg
    ? reg.fitted.map((f, i) => ({ x: f, y: reg.resid[i], tip: `ŷ = ${num(f)} · residuo = ${fmt(reg.resid[i], 3)}` }))
    : []

  const alphaHint = !isNaN(alphaP) ? `Se interpreta como ${(alphaP * 100).toFixed(2)} %` : 'Acepta 0.05 o 5 (porcentaje)'
  const rechazaF = reg ? reg.pF <= alphaP : false
  const xNames = calc.nombres ? calc.nombres.slice(0, calc.k) : []

  return (
    <Screen title="Regresión múltiple" onBack={onBack} wide>
      <div className="calc-grid">
        <form className="panel" onSubmit={(e) => { e.preventDefault(); setTocado(true) }} noValidate>
          <Step n="1" title="Datos">
            <p className="step-note">
              Una observación por línea. Las primeras columnas son las variables X y <b>la última es Y</b>.
              Separa con espacio, coma o tab (sirve pegar desde Excel). Si la primera línea son nombres, se usan en los resultados.
            </p>
            <Field label="X₁  X₂  …  Y" adorn={null}>
              <textarea className="field-input field-textarea" rows={9} value={texto}
                onChange={(e) => setTexto(e.target.value)}
                placeholder={'Horas  Práctica  Nota\n2  5  8\n3  4  9\n4  7  14'} />
            </Field>

          </Step>

          <Step n="2" title="Análisis">
            <div className="field-row">
              <Field label="Nivel de significancia" adorn="α" hint={alphaHint}>
                <input className="field-input" type="number" step="any" inputMode="decimal"
                  value={alpha} onChange={(e) => setAlpha(e.target.value)} placeholder="0.05" />
              </Field>
              <Field label="Predecir con X =" adorn="x₀" hint="Opcional: un valor por variable, en orden">
                <input className="field-input" type="text" value={x0}
                  onChange={(e) => setX0(e.target.value)} placeholder="Ej. 6 8" />
              </Field>
            </div>
          </Step>

          <div className="actions">
            <button type="submit" className="btn btn-primary">Calcular</button>
            <button type="button" className="btn btn-glass"
              onClick={() => { setTexto(''); setX0(''); setAlpha('0.05'); setTocado(false) }}>Limpiar</button>
          </div>
        </form>

        <div className="stage">
          <Stage resultado={resultado}>
            <XYChart
              points={obsVsPred}
              curves={reg ? [{ pts: [[lo, lo], [hi, hi]], dash: '7 6', color: '#ecdcaa', width: 2 }] : []}
              xLabel="Valor predicho ŷ"
              yLabel={`${ny} observada`}
              label={`Valores observados contra valores predichos. ${resultado && !resultado.error ? resultado.label : ''}`}
            />
          </Stage>

          {reg && (
            <div className="stage-inner stage-extra" key={`${reg.r2}-${alphaP}-${reg.n}`}>
              <section className="block stagger" style={{ '--i': 0 }}>
                <h3 className="block-title">Ecuación de regresión</h3>
                <p className="formula">{ecuacion(xNames, reg.beta)}</p>
                <p className="block-note" style={{ margin: 0 }}>
                  Cada coeficiente es el cambio promedio en {ny} por cada unidad que aumenta esa variable,
                  manteniendo fijas las demás. Los puntos de la gráfica deben quedar cerca de la línea punteada (ŷ = y).
                </p>
              </section>

              <section className="block stagger" style={{ '--i': 1 }}>
                <h3 className="block-title">Prueba F global del modelo</h3>
                <dl className="facts">
                  <div><dt>H₀</dt><dd>β₁ = … = β<sub>k</sub> = 0 (ninguna variable ayuda a explicar {ny})</dd></div>
                  <div><dt>Hₐ</dt><dd>Al menos un β<sub>j</sub> ≠ 0</dd></div>
                  <div><dt>Estadístico</dt><dd>F = CMR / CME = {fmt(reg.msr)} / {fmt(reg.mse)} = <b>{fmt(reg.F)}</b> con ({reg.dfR}, {reg.dfE}) gl</dd></div>
                  <div><dt>Valor p</dt><dd><b>{fmtP(reg.pF)}</b> (α = {fmt(alphaP, 4)})</dd></div>
                  <div>
                    <dt>Decisión</dt>
                    <dd><b className={rechazaF ? 'tag-reject' : 'tag-keep'}>{rechazaF ? 'Se rechaza H₀' : 'No se rechaza H₀'}</b></dd>
                  </div>
                  <div>
                    <dt>Conclusión</dt>
                    <dd>
                      {rechazaF
                        ? `El modelo es significativo: al menos una variable explica ${ny}. R² = ${fmt(reg.r2 * 100, 2)} % (ajustada ${fmt(reg.r2adj * 100, 2)} %).`
                        : `Con α = ${fmt(alphaP, 4)} no hay evidencia de que el modelo explique ${ny}.`}
                    </dd>
                  </div>
                </dl>
              </section>

              <section className="stagger" style={{ '--i': 2 }}>
                <h3 className="block-title">Tabla ANOVA</h3>
                <div className="table-wrap">
                  <table className="table table-compact">
                    <thead><tr><th>Fuente</th><th>Suma de cuadrados</th><th>gl</th><th>Cuadrado medio</th><th>F</th><th>Valor p</th></tr></thead>
                    <tbody>
                      <tr><td>Regresión</td><td>{fmt(reg.ssr)}</td><td>{reg.dfR}</td><td>{fmt(reg.msr)}</td><td>{fmt(reg.F)}</td><td>{fmtP(reg.pF)}</td></tr>
                      <tr><td>Error</td><td>{fmt(reg.sse)}</td><td>{reg.dfE}</td><td>{fmt(reg.mse)}</td><td /><td /></tr>
                      <tr><td>Total</td><td>{fmt(reg.sst)}</td><td>{reg.n - 1}</td><td /><td /><td /></tr>
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="stagger" style={{ '--i': 3 }}>
                <h3 className="block-title">Coeficientes y pruebas t</h3>
                <div className="table-wrap">
                  <table className="table table-compact">
                    <thead><tr><th>Término</th><th>Estimación</th><th>Error estándar</th><th>t</th><th>Valor p</th><th>IC {fmt((1 - alphaP) * 100, 0)} %</th><th>¿Significativo?</th></tr></thead>
                    <tbody>
                      {reg.beta.map((b, i) => (
                        <tr key={i}>
                          <td>{i === 0 ? 'Intercepto' : xNames[i - 1]}</td>
                          <td>{fmt(b)}</td><td>{fmt(reg.se[i])}</td><td>{fmt(reg.t[i])}</td><td>{fmtP(reg.p_t[i])}</td>
                          <td>({fmt(reg.ci[i][0])}, {fmt(reg.ci[i][1])})</td>
                          <td><b className={reg.p_t[i] <= alphaP ? 'tag-reject' : 'tag-keep'}>{reg.p_t[i] <= alphaP ? 'Sí' : 'No'}</b></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="block-note" style={{ margin: '14px 4px 0' }}>
                  Para cada variable, H₀: β<sub>j</sub> = 0 con {reg.dfE} gl. Una variable no significativa
                  puede quitarse del modelo y volver a calcular.
                </p>
              </section>

              {calc.pred && (
                <section className="block stagger" style={{ '--i': 4 }}>
                  <h3 className="block-title">Predicción</h3>
                  <dl className="facts">
                    <div><dt>Con</dt><dd>{xNames.map((n, i) => `${n} = ${num(calc.pred.x0[i])}`).join(' · ')}</dd></div>
                    <div><dt>Estimación</dt><dd>ŷ = <b>{fmt(calc.pred.yh)}</b></dd></div>
                    <div><dt>IC de la media</dt><dd>({fmt(calc.pred.ci[0])}, {fmt(calc.pred.ci[1])})</dd></div>
                    <div><dt>IC individual</dt><dd>({fmt(calc.pred.pi[0])}, {fmt(calc.pred.pi[1])}) para una observación nueva</dd></div>
                  </dl>
                </section>
              )}

              <section className="block stagger" style={{ '--i': 5 }}>
                <h3 className="block-title">Residuos</h3>
                <p className="block-note">
                  Residuos contra valores predichos: deben repartirse al azar alrededor de 0, sin curva ni embudo.
                </p>
                <XYChart points={residuos} hline={0} xLabel="Valor predicho ŷ" yLabel="Residuo" height={0.5}
                  label="Residuos contra valores predichos" />
                <details className="block-details" style={{ marginTop: 14 }}>
                  <summary>Ver la tabla de datos, ajustados y residuos</summary>
                  <div className="table-wrap" style={{ marginTop: 12 }}>
                    <table className="table table-compact">
                      <thead><tr><th>#</th>{xNames.map((n) => <th key={n}>{n}</th>)}<th>{ny}</th><th>ŷ</th><th>y − ŷ</th></tr></thead>
                      <tbody>
                        {reg.fitted.map((f, i) => (
                          <tr key={i}>
                            <td>{i + 1}</td>
                            {calc.X[i].map((v, j) => <td key={j}>{num(v)}</td>)}
                            <td>{num(reg.y[i])}</td><td>{fmt(f)}</td><td>{fmt(reg.resid[i])}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              </section>
            </div>
          )}
        </div>
      </div>
    </Screen>
  )
}
