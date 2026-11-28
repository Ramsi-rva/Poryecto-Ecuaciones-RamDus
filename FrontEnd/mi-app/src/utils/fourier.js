// ─────────────────────────────────────────────────────────────
// fourier.js — Serie de Fourier de una función escalonada a trozos
//
// f(x) está definida en [a, b) con tramos constantes (x₁, x₂, c) y se
// extiende con periodo T = b − a. Con ω = 2π/T:
//
//   f(x) ≈ a₀/2 + Σ [ aₙ cos(nωx) + bₙ sin(nωx) ]
//   a₀ = (2/T) ∫ f dx   aₙ = (2/T) ∫ f cos(nωx) dx   bₙ = (2/T) ∫ f sin(nωx) dx
//
// Como cada tramo es constante, las integrales son exactas (forma cerrada):
//   a₀ = (2/T) Σ c (x₂ − x₁)
//   aₙ = (1/nπ) Σ c [ sin(nω x₂) − sin(nω x₁) ]
//   bₙ = (1/nπ) Σ c [ cos(nω x₁) − cos(nω x₂) ]
//
// Convención "a₀/2" (por defecto) o "a₀" (la constante es el promedio).
// ─────────────────────────────────────────────────────────────

import { evalExpr } from './expr'

// Valida y ordena los tramos. Los huecos valen 0. Devuelve { error } o la definición.
export function definirFuncion(aTxt, bTxt, filas) {
  const A = evalExpr(aTxt)
  const B = evalExpr(bTxt)
  if (A.error) return { error: `Inicio del periodo: ${A.error === 'vacío' ? 'escribe un valor (p. ej. -pi)' : A.error}.` }
  if (B.error) return { error: `Fin del periodo: ${B.error === 'vacío' ? 'escribe un valor (p. ej. pi)' : B.error}.` }
  const a = A.value
  const b = B.value
  if (!(b > a)) return { error: 'El fin del periodo debe ser mayor que el inicio.' }

  const tramos = []
  for (let i = 0; i < filas.length; i++) {
    const f = filas[i]
    const vacia = [f.x1, f.x2, f.c].every((t) => String(t).trim() === '')
    if (vacia) continue
    const x1 = evalExpr(f.x1)
    const x2 = evalExpr(f.x2)
    const c = evalExpr(f.c)
    const n = i + 1
    if (x1.error) return { error: `Tramo ${n}, "desde": ${x1.error === 'vacío' ? 'falta el valor' : x1.error}.` }
    if (x2.error) return { error: `Tramo ${n}, "hasta": ${x2.error === 'vacío' ? 'falta el valor' : x2.error}.` }
    if (c.error) return { error: `Tramo ${n}, "valor": ${c.error === 'vacío' ? 'falta el valor' : c.error}.` }
    if (!(x2.value > x1.value)) return { error: `Tramo ${n}: "hasta" debe ser mayor que "desde".` }
    const eps = 1e-9 * (b - a)
    if (x1.value < a - eps || x2.value > b + eps) return { error: `Tramo ${n}: queda fuera del periodo [${fmtNum(a)}, ${fmtNum(b)}].` }
    tramos.push({ x1: Math.max(a, x1.value), x2: Math.min(b, x2.value), c: c.value })
  }
  if (tramos.length === 0) return { error: 'Agrega al menos un tramo con su valor.' }
  tramos.sort((p, q) => p.x1 - q.x1)
  for (let i = 1; i < tramos.length; i++) {
    if (tramos[i].x1 < tramos[i - 1].x2 - 1e-9 * (b - a)) {
      return { error: `Los tramos se traslapan cerca de x = ${fmtNum(tramos[i].x1)}. Cada tramo debe empezar donde termina el anterior.` }
    }
  }
  return { a, b, T: b - a, L: (b - a) / 2, w: (2 * Math.PI) / (b - a), tramos }
}

// ── Modo f(x) general: expresión en x, integrales por Simpson ─────────

const MUESTRAS = 8000 // par; subintervalos de Simpson

// Valida la expresión y la muestrea en [a, b]. Devuelve { error } o la definición.
export function definirExpresion(aTxt, bTxt, fTxt, paramTxt = '1') {
  const A = evalExpr(aTxt)
  const B = evalExpr(bTxt)
  if (A.error) return { error: `Inicio del intervalo: ${A.error === 'vacío' ? 'escribe un valor (p. ej. -pi)' : A.error}.` }
  if (B.error) return { error: `Fin del intervalo: ${B.error === 'vacío' ? 'escribe un valor (p. ej. pi)' : B.error}.` }
  if (!(B.value > A.value)) return { error: 'El fin del intervalo debe ser mayor que el inicio.' }
  const P = String(paramTxt).trim() === '' ? { value: 1 } : evalExpr(paramTxt)
  if (P.error) return { error: `Parámetro a: ${P.error}.` }
  if (String(fTxt).trim() === '') return { error: 'Escribe la función f(x), por ejemplo x^2 o (pi - x)*sin(x).' }
  const a = A.value
  const b = B.value
  const T = b - a
  const h = T / MUESTRAS
  const ys = new Float64Array(MUESTRAS + 1)
  for (let i = 0; i <= MUESTRAS; i++) {
    const x = a + i * h
    const r = evalExpr(fTxt, { x, a: P.value })
    if (r.error) return { error: `f(x): ${r.error} (en x = ${fmtNum(x)}).` }
    ys[i] = r.value
  }
  const def = { modo: 'expr', a, b, T, L: T / 2, w: (2 * Math.PI) / T, h, ys, fTxt, param: P.value }
  def.intF2 = simpson(ys, h, (_, y) => y * y)
  return def
}

function simpson(ys, h, g) {
  const M = ys.length - 1
  let s = g(0, ys[0]) + g(M, ys[M])
  for (let i = 1; i < M; i++) s += (i % 2 ? 4 : 2) * g(i, ys[i])
  return (s * h) / 3
}

// f en x (extensión periódica) para dibujar el modo expresión
export function valorExpr(def, x) {
  const u = def.a + ((((x - def.a) % def.T) + def.T) % def.T)
  const r = evalExpr(def.fTxt, { x: u, a: def.param })
  return r.error ? NaN : r.value
}

function coeficientesNum(def, N, mitad) {
  const { T, w, a, h, ys } = def
  const a0 = simpson(ys, h, (_, y) => y) * (mitad ? 2 / T : 1 / T)
  const an = [0]
  const bn = [0]
  for (let n = 1; n <= N; n++) {
    an.push((2 / T) * simpson(ys, h, (i, y) => y * Math.cos(n * w * (a + i * h))))
    bn.push((2 / T) * simpson(ys, h, (i, y) => y * Math.sin(n * w * (a + i * h))))
  }
  return { a0, an, bn, mitad }
}

// Coeficientes hasta N. Devuelve { a0, an[1..N], bn[1..N] } (índice 0 de an/bn sin uso)
export function coeficientes(def, N, mitad = true) {
  if (def.modo === 'expr') return coeficientesNum(def, N, mitad)
  const { T, w, tramos } = def
  let a0 = 0
  for (const t of tramos) a0 += t.c * (t.x2 - t.x1)
  a0 *= mitad ? 2 / T : 1 / T
  const an = [0]
  const bn = [0]
  for (let n = 1; n <= N; n++) {
    let s = 0
    let q = 0
    for (const t of tramos) {
      s += t.c * (Math.sin(n * w * t.x2) - Math.sin(n * w * t.x1))
      q += t.c * (Math.cos(n * w * t.x1) - Math.cos(n * w * t.x2))
    }
    an.push(s / (n * Math.PI))
    bn.push(q / (n * Math.PI))
  }
  return { a0, an, bn, mitad }
}

// Suma parcial S_N(x)
export function sumaParcial(def, coef, N, x) {
  const { w } = def
  let s = coef.mitad ? coef.a0 / 2 : coef.a0
  for (let n = 1; n <= N; n++) {
    const t = n * w * x
    s += coef.an[n] * Math.cos(t) + coef.bn[n] * Math.sin(t)
  }
  return s
}

// Valor de f (extensión periódica); en los saltos devuelve el promedio de los lados
export function valorF(def, x) {
  const { a, T, tramos } = def
  const u = a + ((((x - a) % T) + T) % T)
  for (const t of tramos) if (u >= t.x1 && u < t.x2) return t.c
  return 0
}

// Error cuadrático medio de S_N por Parseval:
//   ‖f − S_N‖² = ∫f² − (T/2)(a₀²/2 + Σ(aₙ² + bₙ²))   (con a₀ = (2/T)∫f)
export function errorRMS(def, coef, N) {
  const { T, tramos } = def
  const intF2 = def.intF2 ?? tramos.reduce((s, t) => s + t.c * t.c * (t.x2 - t.x1), 0)
  const a0 = coef.mitad ? coef.a0 : 2 * coef.a0 // forma estándar
  let suma = (a0 * a0) / 2
  for (let n = 1; n <= N; n++) suma += coef.an[n] ** 2 + coef.bn[n] ** 2
  const err2 = intF2 - (T / 2) * suma
  return Math.sqrt(Math.max(0, err2) / T)
}

// ¿Son nulos todos los aₙ (función impar) o todos los bₙ (función par)?
export function simetria(coef, N) {
  const tol = 1e-9
  const M = Math.min(N, 60)
  let anCero = true
  let bnCero = true
  for (let n = 1; n <= M; n++) {
    if (Math.abs(coef.an[n]) > tol) anCero = false
    if (Math.abs(coef.bn[n]) > tol) bnCero = false
  }
  return { anCero, bnCero }
}

// ── Formato ──────────────────────────────────────────────────

export function fmtNum(v, d = 4) {
  if (!Number.isFinite(v)) return '∞'
  const r = Math.abs(v) < 5 * 10 ** (-d - 1) ? 0 : v
  return r.toFixed(d).replace(/\.?0+$/, '') || '0'
}

// Un número como fracción de π cuando se puede: π, −π/2, 3π/4 …; si no, decimal
export function fmtPi(v, maxDen = 24) {
  if (Math.abs(v) < 1e-12) return '0'
  const k = v / Math.PI
  for (let d = 1; d <= maxDen; d++) {
    const n = Math.round(k * d)
    if (n !== 0 && Math.abs(k * d - n) < 1e-9) {
      const sgn = n < 0 ? '−' : ''
      const an = Math.abs(n)
      const num = an === 1 ? 'π' : `${an}π`
      return d === 1 ? `${sgn}${num}` : `${sgn}${num}/${d}`
    }
  }
  if (Math.abs(v - Math.round(v)) < 1e-9) return String(Math.round(v)).replace('-', '−')
  return fmtNum(v, 4).replace('-', '−')
}

// Fracción simple (para el argumento nπ·u): 1 → "", 1/2 → "/2"
export function fmtU(u, maxDen = 24) {
  if (Math.abs(u) < 1e-12) return '0'
  for (let d = 1; d <= maxDen; d++) {
    const n = Math.round(u * d)
    if (n !== 0 && Math.abs(u * d - n) < 1e-9) {
      const sgn = n < 0 ? '−' : ''
      const an = Math.abs(n)
      if (d === 1) return `${sgn}${an === 1 ? '' : an}`
      return `${sgn}${an === 1 ? '' : an}/${d}`
    }
  }
  return fmtNum(u, 4).replace('-', '−')
}
