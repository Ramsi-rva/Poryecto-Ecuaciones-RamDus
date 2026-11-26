// ─────────────────────────────────────────────────────────────
// regression.js — Regresión lineal simple y múltiple (mínimos
// cuadrados), tabla ANOVA, pruebas t, intervalos y predicción.
// ─────────────────────────────────────────────────────────────

import { tInv, tSf, fSf, fInv } from './distributions'

const sum = (a) => a.reduce((s, v) => s + v, 0)
const mean = (a) => sum(a) / a.length

// p de dos colas para un estadístico t (sin perder precisión)
const pTwo = (t, df) => (Number.isFinite(t) ? Math.min(1, 2 * tSf(Math.abs(t), df)) : 0)

// ══ REGRESIÓN SIMPLE ═════════════════════════════════════════

export function simpleRegression(x, y, alpha = 0.05) {
  const n = x.length
  if (n !== y.length) return { error: 'X y Y deben tener la misma cantidad de datos.' }
  if (n < 3) return { error: 'Necesitas al menos 3 pares de datos.' }
  const xb = mean(x)
  const yb = mean(y)
  const Sxx = sum(x.map((v) => (v - xb) ** 2))
  const Syy = sum(y.map((v) => (v - yb) ** 2))
  const Sxy = sum(x.map((v, i) => (v - xb) * (y[i] - yb)))
  if (!(Sxx > 0)) return { error: 'Todos los valores de X son iguales: no se puede ajustar una recta.' }

  const b1 = Sxy / Sxx
  const b0 = yb - b1 * xb
  const fitted = x.map((v) => b0 + b1 * v)
  const resid = y.map((v, i) => v - fitted[i])
  const sse = Math.max(0, sum(resid.map((e) => e * e)))
  const sst = Syy
  const ssr = Math.max(0, sst - sse)
  const dfE = n - 2
  const mse = sse / dfE
  const s = Math.sqrt(mse)
  const seB1 = s / Math.sqrt(Sxx)
  const seB0 = s * Math.sqrt(1 / n + (xb * xb) / Sxx)
  const tB1 = b1 / seB1
  const tB0 = b0 / seB0
  const r = Syy > 0 ? Sxy / Math.sqrt(Sxx * Syy) : 0
  const r2 = sst > 0 ? ssr / sst : 0
  const F = mse > 0 ? ssr / mse : Infinity
  const tc = tInv(1 - alpha / 2, dfE)

  return {
    n, xb, yb, Sxx, Syy, Sxy, b0, b1, fitted, resid,
    sse, ssr, sst, dfE, mse, s, seB0, seB1, tB0, tB1,
    pB0: pTwo(tB0, dfE), pB1: pTwo(tB1, dfE),
    r, r2, r2adj: sst > 0 ? 1 - (1 - r2) * ((n - 1) / dfE) : 0,
    F, pF: mse > 0 ? fSf(F, 1, dfE) : 0, fCrit: fInv(1 - alpha, 1, dfE),
    tc, ciB1: [b1 - tc * seB1, b1 + tc * seB1], ciB0: [b0 - tc * seB0, b0 + tc * seB0],
    x, y, alpha,
  }
}

// Predicción en x0: ŷ, intervalo de la media y intervalo de una observación nueva
export function predictSimple(res, x0) {
  const yh = res.b0 + res.b1 * x0
  const core = 1 / res.n + (x0 - res.xb) ** 2 / res.Sxx
  const seMean = res.s * Math.sqrt(core)
  const sePred = res.s * Math.sqrt(1 + core)
  return {
    yh, seMean, sePred,
    ci: [yh - res.tc * seMean, yh + res.tc * seMean],
    pi: [yh - res.tc * sePred, yh + res.tc * sePred],
  }
}

// Estimación inversa: x̂ = (y₀ − b₀) / b₁ (como en la calibración)
export function inverseSimple(res, y0) {
  return res.b1 === 0 ? NaN : (y0 - res.b0) / res.b1
}

// ══ REGRESIÓN MÚLTIPLE (QR por Gram–Schmidt modificado) ══════
// X: filas de n × k variables explicativas (sin la columna de unos)

export function multipleRegression(X, y, alpha = 0.05) {
  const n = y.length
  const k = X[0].length
  const p = k + 1
  if (n <= p) return { error: `Necesitas más datos (${n}) que parámetros (${p}). Agrega observaciones o quita variables.` }

  // Matriz de diseño por columnas: [1, x1, …, xk]
  const cols = [Array(n).fill(1)]
  for (let j = 0; j < k; j++) cols.push(X.map((row) => row[j]))

  // Q (columnas ortonormales) y R (triangular superior)
  const Q = []
  const R = Array.from({ length: p }, () => Array(p).fill(0))
  for (let j = 0; j < p; j++) {
    const v = cols[j].slice()
    const norm0 = Math.sqrt(sum(v.map((a) => a * a)))
    for (let i = 0; i < j; i++) {
      const rij = sum(Q[i].map((a, t) => a * v[t]))
      R[i][j] = rij
      for (let t = 0; t < n; t++) v[t] -= rij * Q[i][t]
    }
    // segunda pasada para estabilidad numérica
    for (let i = 0; i < j; i++) {
      const c = sum(Q[i].map((a, t) => a * v[t]))
      R[i][j] += c
      for (let t = 0; t < n; t++) v[t] -= c * Q[i][t]
    }
    const rjj = Math.sqrt(sum(v.map((a) => a * a)))
    if (!(rjj > 1e-9 * Math.max(norm0, 1e-300))) {
      return {
        error: j === 0
          ? 'La columna de unos es degenerada.'
          : `La variable X${j} es combinación lineal de las demás (colinealidad perfecta). Quítala o cámbiala.`,
      }
    }
    R[j][j] = rjj
    Q.push(v.map((a) => a / rjj))
  }

  // β = R⁻¹ Qᵀ y
  const qty = Q.map((q) => sum(q.map((a, t) => a * y[t])))
  const beta = Array(p).fill(0)
  for (let i = p - 1; i >= 0; i--) {
    let s = qty[i]
    for (let j = i + 1; j < p; j++) s -= R[i][j] * beta[j]
    beta[i] = s / R[i][i]
  }

  // (XᵀX)⁻¹ = R⁻¹ R⁻ᵀ
  const Rinv = Array.from({ length: p }, () => Array(p).fill(0))
  for (let c = 0; c < p; c++) {
    for (let i = p - 1; i >= 0; i--) {
      let s = i === c ? 1 : 0
      for (let j = i + 1; j < p; j++) s -= R[i][j] * Rinv[j][c]
      Rinv[i][c] = s / R[i][i]
    }
  }
  const diag = Array(p).fill(0)
  for (let i = 0; i < p; i++) for (let j = 0; j < p; j++) diag[i] += Rinv[i][j] ** 2

  const fitted = X.map((row) => beta[0] + sum(row.map((v, j) => v * beta[j + 1])))
  const resid = y.map((v, i) => v - fitted[i])
  const yb = mean(y)
  const sse = Math.max(0, sum(resid.map((e) => e * e)))
  const sst = sum(y.map((v) => (v - yb) ** 2))
  const ssr = Math.max(0, sst - sse)
  const dfR = k
  const dfE = n - p
  const mse = sse / dfE
  const s = Math.sqrt(mse)
  const se = diag.map((d) => s * Math.sqrt(d))
  const t = beta.map((b, i) => b / se[i])
  const tc = tInv(1 - alpha / 2, dfE)
  const r2 = sst > 0 ? ssr / sst : 0
  const r2adj = sst > 0 ? 1 - (1 - r2) * ((n - 1) / dfE) : 0
  const F = mse > 0 ? ssr / dfR / mse : Infinity

  return {
    n, k, p, beta, se, t, p_t: t.map((v) => pTwo(v, dfE)),
    ci: beta.map((b, i) => [b - tc * se[i], b + tc * se[i]]),
    fitted, resid, sse, ssr, sst, dfR, dfE, msr: ssr / dfR, mse, s,
    r2, r2adj, r: Math.sqrt(r2), F, pF: mse > 0 ? fSf(F, dfR, dfE) : 0, tc, alpha, yb,
    Rinv, y,
    // covarianza de los coeficientes (para intervalos de predicción)
    covUnscaled: (() => {
      const C = Array.from({ length: p }, () => Array(p).fill(0))
      for (let i = 0; i < p; i++) for (let j = 0; j < p; j++) {
        let s2 = 0
        for (let m = 0; m < p; m++) s2 += Rinv[i][m] * Rinv[j][m]
        C[i][j] = s2
      }
      return C
    })(),
  }
}

// Predicción para un vector x0 de longitud k
export function predictMultiple(res, x0) {
  const v = [1, ...x0]
  const yh = sum(v.map((a, i) => a * res.beta[i]))
  let q = 0
  for (let i = 0; i < res.p; i++) for (let j = 0; j < res.p; j++) q += v[i] * res.covUnscaled[i][j] * v[j]
  const seMean = res.s * Math.sqrt(q)
  const sePred = res.s * Math.sqrt(1 + q)
  return {
    yh, seMean, sePred,
    ci: [yh - res.tc * seMean, yh + res.tc * seMean],
    pi: [yh - res.tc * sePred, yh + res.tc * sePred],
  }
}

// ══ LECTURA DE TABLAS PEGADAS ════════════════════════════════
// Una fila por línea; columnas separadas por tab, coma, punto y coma o espacios.
// Si la primera línea no es numérica se toma como encabezado.

export function parseTable(text) {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  if (lines.length === 0) return { rows: [], headers: null, error: null }
  const split = (l) => l.split(/[\t;,\s]+/).filter(Boolean)
  let headers = null
  let body = lines
  const first = split(lines[0])
  if (first.some((t) => !Number.isFinite(Number(t)))) {
    headers = first
    body = lines.slice(1)
  }
  const rows = []
  for (let i = 0; i < body.length; i++) {
    const parts = split(body[i])
    const nums = parts.map(Number)
    const bad = parts.find((_, j) => !Number.isFinite(nums[j]))
    if (bad !== undefined) return { rows: [], headers, error: `Línea ${i + 1 + (headers ? 1 : 0)}: "${bad}" no es un número. Usa punto decimal.` }
    rows.push(nums)
  }
  const w = rows.length ? rows[0].length : 0
  const off = rows.findIndex((r) => r.length !== w)
  if (off >= 0) return { rows: [], headers, error: `La línea ${off + 1 + (headers ? 1 : 0)} tiene ${rows[off].length} columnas y la primera tiene ${w}. Todas deben tener las mismas.` }
  return { rows, headers, error: null }
}
