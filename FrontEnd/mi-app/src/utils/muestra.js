// ─────────────────────────────────────────────────────────────
// muestra.js — Tamaño de muestra n para estimar una media o una
// proporción, con corrección opcional por población finita.
// ─────────────────────────────────────────────────────────────

import { normalInv, tInv } from './distributions'

// Valor crítico z de un nivel de confianza (dos colas)
export const zConf = (conf) => normalInv(1 - (1 - conf) / 2)

// Corrección por población finita
export const finita = (n0, N) => n0 / (1 + (n0 - 1) / N)

// Tamaño de muestra para estimar una media con margen de error E.
//  · σ conocida:      n = (z σ / E)²
//  · σ desconocida:   n = (t s / E)², con t de n − 1 gl (iterado hasta estabilizarse)
export function sampleSizeMean({ sd, E, conf, known, N = null }) {
  const z = zConf(conf)
  let crit = z
  let n0 = (z * sd / E) ** 2
  let pasos = 0
  if (!known) {
    // Iteración: t depende de n y n depende de t
    let n = Math.max(2, Math.ceil(n0))
    for (pasos = 1; pasos <= 100; pasos++) {
      crit = tInv(1 - (1 - conf) / 2, n - 1)
      const nuevo = Math.max(2, Math.ceil((crit * sd / E) ** 2))
      if (nuevo === n) break
      n = nuevo
    }
    n0 = (crit * sd / E) ** 2
  }
  return armar({ n0, N, z, crit, known, pasos })
}

// Tamaño de muestra para estimar una proporción: n = z² p (1 − p) / E²
export function sampleSizeProp({ p, E, conf, N = null }) {
  const z = zConf(conf)
  const n0 = (z * z * p * (1 - p)) / (E * E)
  return armar({ n0, N, z, crit: z, known: true, pasos: 0 })
}

function armar({ n0, N, z, crit, known, pasos }) {
  const nInf = Math.ceil(n0 - 1e-9)
  let nFin = null
  let n = nInf
  if (N) {
    nFin = Math.ceil(finita(n0, N) - 1e-9)
    n = Math.min(nFin, N)
  }
  return { n0, nInf, nFin, n, z, crit, known, pasos }
}

// Margen de error alcanzado con n observaciones (para la gráfica n vs E)
export const marginMean = ({ sd, n, conf, known }) =>
  (known ? zConf(conf) : tInv(1 - (1 - conf) / 2, Math.max(1, n - 1))) * sd / Math.sqrt(n)
export const marginProp = ({ p, n, conf }) => zConf(conf) * Math.sqrt((p * (1 - p)) / n)
