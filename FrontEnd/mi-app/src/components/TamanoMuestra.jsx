// ─────────────────────────────────────────────────────────────
// TamanoMuestra.jsx — Tamaño de muestra n para estimar una media
// o una proporción, con o sin población finita.
// ─────────────────────────────────────────────────────────────

import { useState, useMemo } from 'react'
import './Calculadora.css'
import Screen from './Screen'
import XYChart from './XYChart'
import { Field, Switch, Tiles, Step, Stage } from './ui'
import { parseProb } from '../utils/distributions'
import { sampleSizeMean, sampleSizeProp } from '../utils/muestra'

const fmt = (v, d = 4) => Number(v).toFixed(d)
const ent = (v) => Math.round(v).toLocaleString('en-US')

const TIPOS = [
  { value: 'mean', sym: 'n = (zσ/E)²', title: 'Estimar una media', desc: 'Con σ o con s' },
  { value: 'prop', sym: 'n = z²pq/E²', title: 'Estimar una proporción', desc: 'Porcentajes y encuestas' },
]

// Todo el cálculo vive fuera del componente (función pura)
function calcular({ tipo, sd, E, p, conf, N, known }) {
  if (isNaN(conf)) return { error: 'Ingresa un nivel de confianza válido (0.95 o 95).' }
  const usaN = N !== ''
  const Nv = parseFloat(N)
  if (usaN && !(Number.isInteger(Nv) && Nv >= 2)) return { error: 'El tamaño de la población N debe ser un entero mayor o igual a 2.' }
  const Npop = usaN ? Nv : null

  if (tipo === 'mean') {
    const s = parseFloat(sd)
    const e = parseFloat(E)
    if (!(s > 0)) return { error: known ? 'Ingresa la desviación estándar σ (mayor que 0).' : 'Ingresa la desviación estándar s (mayor que 0).' }
    if (!(e > 0)) return { error: 'Ingresa el margen de error E (mayor que 0), en las mismas unidades que σ.' }
    const res = sampleSizeMean({ sd: s, E: e, conf, known, N: Npop })
    const curva = []
    for (let i = 0; i <= 40; i++) {
      const ei = e * (0.4 + (i / 40) * 2.2)
      curva.push([ei, sampleSizeMean({ sd: s, E: ei, conf, known, N: Npop }).n])
    }
    return { res, tipo, s, e, curva, Npop }
  }

  const e = parseProb(E)
  if (isNaN(e)) return { error: 'Ingresa el margen de error E como proporción o porcentaje (0.05 o 5).' }
  const pTxt = p.trim()
  const pv = pTxt === '' ? 0.5 : parseProb(pTxt)
  if (isNaN(pv)) return { error: 'La proporción esperada p debe estar entre 0 y 1 (0.3 o 30). Déjala vacía si no la conoces.' }
  const res = sampleSizeProp({ p: pv, E: e, conf, N: Npop })
  const curva = []
  for (let i = 0; i <= 40; i++) {
    const ei = e * (0.4 + (i / 40) * 2.2)
    if (ei < 1) curva.push([ei, sampleSizeProp({ p: pv, E: ei, conf, N: Npop }).n])
  }
  return { res, tipo, pv, pSupuesta: pTxt === '', e, curva, Npop }
}

export default function TamanoMuestra({ onBack }) {
  const [tipo, setTipo] = useState('mean')
  const [known, setKnown] = useState(true)
  const [sd, setSd] = useState('')
  const [E, setE] = useState('')
  const [p, setP] = useState('')
  const [conf, setConf] = useState('0.95')
  const [N, setN] = useState('')
  const [tocado, setTocado] = useState(false)

  const confP = parseProb(conf)
  const calc = useMemo(
    () => calcular({ tipo, sd, E, p, conf: confP, N, known }),
    [tipo, sd, E, p, confP, N, known],
  )
  const r = calc.res

  let resultado = null
  if (r) {
    const base = tipo === 'mean'
      ? `Media · ${known ? 'σ conocida (z)' : 's muestral (t)'}`
      : 'Proporción'
    resultado = {
      label: `${base}  ·  confianza ${fmt(confP * 100, 2)} %${calc.Npop ? `  ·  población N = ${ent(calc.Npop)}` : ''}`,
      cards: [
        { label: 'Tamaño de muestra necesario n', value: ent(r.n) },
        { label: 'n sin redondear', value: fmt(r.n0, 2) },
        { label: tipo === 'mean' && !known ? 't crítico' : 'z crítico', value: fmt(r.crit) },
        ...(calc.Npop ? [{ label: 'n sin corrección por población finita', value: ent(r.nInf) }] : []),
        { label: 'Margen de error E', value: tipo === 'mean' ? fmt(calc.e) : `${fmt(calc.e * 100, 2)} %` },
      ],
    }
  } else if (tocado) {
    resultado = { error: calc.error }
  }

  const grafica = r && calc.curva.length > 1 ? {
    curves: [{ pts: calc.curva }],
    markers: [{ x: calc.e, y: r.n, label: `n = ${ent(r.n)}` }],
  } : { curves: [], markers: [] }

  function limpiar() {
    setSd(''); setE(''); setP(''); setConf('0.95'); setN(''); setTocado(false)
  }

  const confHint = !isNaN(confP) ? `Se interpreta como ${(confP * 100).toFixed(2)} %` : 'Acepta 0.95 o 95 (porcentaje)'

  return (
    <Screen title="Tamaño de muestra n" onBack={onBack} wide>
      <div className="calc-grid">
        <form className="panel" onSubmit={(e) => { e.preventDefault(); setTocado(true) }} noValidate>
          <Step n="1" title="¿Qué vas a estimar?">
            <Tiles label="Parámetro" value={tipo} onChange={(v) => { setTipo(v); setTocado(false) }} options={TIPOS} />
          </Step>

          <Step n="2" title="Precisión deseada">
            {tipo === 'mean' ? (
              <>
                <div className="field-row">
                  <Field label={known ? 'Desviación estándar σ' : 'Desviación estándar s'} adorn={known ? 'σ' : 's'}>
                    <input className="field-input" type="number" min="0" step="any" inputMode="decimal"
                      value={sd} onChange={(e) => setSd(e.target.value)} placeholder="Ej. 10" />
                  </Field>
                  <Field label="Margen de error E" adorn="E" hint="En las mismas unidades que σ">
                    <input className="field-input" type="number" min="0" step="any" inputMode="decimal"
                      value={E} onChange={(e) => setE(e.target.value)} placeholder="Ej. 2" />
                  </Field>
                </div>
                <Switch checked={known} onChange={setKnown} label="Conozco σ (usar z; si no, uso t con la s de una muestra piloto)" />
              </>
            ) : (
              <div className="field-row">
                <Field label="Proporción esperada p" adorn="p" hint="Vacía = 0.5 (el caso más exigente)">
                  <input className="field-input" type="number" step="any" inputMode="decimal"
                    value={p} onChange={(e) => setP(e.target.value)} placeholder="0.5" />
                </Field>
                <Field label="Margen de error E" adorn="E" hint="0.05 o 5 (porcentaje)">
                  <input className="field-input" type="number" step="any" inputMode="decimal"
                    value={E} onChange={(e) => setE(e.target.value)} placeholder="0.05" />
                </Field>
              </div>
            )}
          </Step>

          <Step n="3" title="Confianza y población">
            <div className="field-row">
              <Field label="Nivel de confianza" adorn="1 − α" hint={confHint}>
                <input className="field-input" type="number" step="any" inputMode="decimal"
                  value={conf} onChange={(e) => setConf(e.target.value)} placeholder="0.95" />
              </Field>
              <Field label="Tamaño de la población N" adorn="N" hint="Opcional: vacío = población muy grande">
                <input className="field-input" type="number" min="2" step="1" inputMode="numeric"
                  value={N} onChange={(e) => setN(e.target.value)} placeholder="Ej. 2000" />
              </Field>
            </div>
          </Step>

          <div className="actions">
            <button type="submit" className="btn btn-primary">Calcular</button>
            <button type="button" className="btn btn-glass" onClick={limpiar}>Limpiar</button>
          </div>
        </form>

        <div className="stage">
          <Stage resultado={resultado}>
            <XYChart
              curves={grafica.curves}
              markers={grafica.markers}
              xLabel={tipo === 'mean' ? 'Margen de error E' : 'Margen de error E (proporción)'}
              yLabel="Tamaño de muestra n"
              label={`Tamaño de muestra n según el margen de error E. ${resultado && !resultado.error ? resultado.label : ''}`}
            />
          </Stage>

          {r && (
            <div className="stage-inner stage-extra" key={`${tipo}-${r.n}-${confP}`}>
              <section className="block stagger" style={{ '--i': 0 }}>
                <h3 className="block-title">Procedimiento</h3>
                <p className="block-note">
                  {tipo === 'mean' ? (
                    known
                      ? <>Con σ conocida se usa z = z<sub>α/2</sub> = <b>{fmt(r.z)}</b>.</>
                      : <>Sin σ se usa t con n − 1 gl. Como t depende de n, se itera hasta que n deje de cambiar ({r.pasos} {r.pasos === 1 ? 'paso' : 'pasos'}): t = <b>{fmt(r.crit)}</b>.</>
                  ) : (
                    <>z = z<sub>α/2</sub> = <b>{fmt(r.z)}</b>.{calc.pSupuesta && <> Como no se conoce p se usa p = 0.5, que da el n más grande (el más seguro).</>}</>
                  )}
                </p>
                <div className="formula-list">
                  {tipo === 'mean' ? (
                    <>
                      <p className="formula">n = ({known ? 'z' : 't'} · {known ? 'σ' : 's'} / E)²</p>
                      <p className="formula">n = ({fmt(r.crit)} · {fmt(calc.s, 4)} / {fmt(calc.e, 4)})² = <b className="highlight">{fmt(r.n0, 4)}</b></p>
                    </>
                  ) : (
                    <>
                      <p className="formula">n = z² · p · (1 − p) / E²</p>
                      <p className="formula">n = {fmt(r.z, 4)}² · {fmt(calc.pv, 4)} · {fmt(1 - calc.pv, 4)} / {fmt(calc.e, 4)}² = <b className="highlight">{fmt(r.n0, 4)}</b></p>
                    </>
                  )}
                  {calc.Npop && (
                    <>
                      <p className="formula">n<sub>ajustada</sub> = n / (1 + (n − 1) / N)</p>
                      <p className="formula">n<sub>ajustada</sub> = {fmt(r.n0, 2)} / (1 + ({fmt(r.n0, 2)} − 1) / {ent(calc.Npop)}) = <b className="highlight">{fmt(r.nFin ? r.n0 / (1 + (r.n0 - 1) / calc.Npop) : r.n0, 2)}</b></p>
                    </>
                  )}
                </div>
                <p className="block-note" style={{ margin: '4px 0 0' }}>
                  Siempre se redondea <b>hacia arriba</b>, porque con menos datos no se alcanzaría la precisión pedida.
                  Necesitas <b>n = {ent(r.n)}</b> observaciones.
                </p>
              </section>
            </div>
          )}
        </div>
      </div>
    </Screen>
  )
}
