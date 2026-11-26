// ─────────────────────────────────────────────────────────────
// XYChart.jsx — Gráfica SVG de dispersión con curvas y bandas
// (regresión simple, residuos, observado vs. predicho, tamaño de muestra)
//   points  : [{ x, y, tip? }]           puntos de datos
//   curves  : [{ pts:[[x,y],…], color, width, dash, dots }]  líneas
//   bands   : [{ upper:[[x,y],…], lower:[[x,y],…], color }]  zonas sombreadas
//   markers : [{ x, y, label, color }]   puntos destacados con etiqueta
//   hline   : y   línea horizontal de referencia (p. ej. 0 en residuos)
// El lienzo mide lo que mide su contenedor, así el texto conserva su
// tamaño real también en celular.
// ─────────────────────────────────────────────────────────────

import { useEffect, useMemo, useRef, useState } from 'react'

const PAD = { top: 26, right: 24, bottom: 58, left: 64 }

// Marcas "bonitas" del eje (1, 2, 5 × 10ⁿ)
function niceTicks(min, max, count = 5) {
  if (!(max > min)) { min -= 1; max += 1 }
  const raw = (max - min) / count
  const mag = 10 ** Math.floor(Math.log10(raw))
  const norm = raw / mag
  const step = (norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10) * mag
  const start = Math.ceil(min / step - 1e-9) * step
  const ticks = []
  for (let v = start; v <= max + step * 1e-9; v += step) ticks.push(Math.abs(v) < step * 1e-9 ? 0 : v)
  const dec = Math.max(0, -Math.floor(Math.log10(step) + 1e-9))
  return { ticks, dec: Math.min(dec, 6) }
}

const minus = (s) => s.replace('-', '−')

export default function XYChart({
  points = [], curves = [], bands = [], markers = [], hline = null,
  xLabel = 'x', yLabel = 'y', label = 'Gráfica de dispersión',
  dotColor = '#9be7ff', height = 0.62,
}) {
  const svgRef = useRef(null)
  const [W, setW] = useState(560)
  const [hover, setHover] = useState(null)

  useEffect(() => {
    const el = svgRef.current
    if (!el || typeof ResizeObserver === 'undefined') return undefined
    const ro = new ResizeObserver(([e]) => {
      const w = Math.round(e.contentRect.width)
      if (w > 0) setW(w)
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const H = Math.max(280, Math.round(W * height))
  const plotW = W - PAD.left - PAD.right
  const plotH = H - PAD.top - PAD.bottom

  // Dominio: todo lo que se dibuja, con un margen del 6 %
  const dom = useMemo(() => {
    const xs = []
    const ys = []
    points.forEach((p) => { xs.push(p.x); ys.push(p.y) })
    markers.forEach((p) => { xs.push(p.x); ys.push(p.y) })
    curves.forEach((c) => c.pts.forEach(([x, y]) => { xs.push(x); ys.push(y) }))
    bands.forEach((b) => [...b.upper, ...b.lower].forEach(([x, y]) => { xs.push(x); ys.push(y) }))
    if (hline !== null) ys.push(hline)
    const fin = (a) => a.filter(Number.isFinite)
    const fx = fin(xs)
    const fy = fin(ys)
    let x0 = fx.length ? Math.min(...fx) : 0
    let x1 = fx.length ? Math.max(...fx) : 1
    let y0 = fy.length ? Math.min(...fy) : 0
    let y1 = fy.length ? Math.max(...fy) : 1
    if (x1 === x0) { x0 -= 1; x1 += 1 }
    if (y1 === y0) { y0 -= 1; y1 += 1 }
    const px = (x1 - x0) * 0.06
    const py = (y1 - y0) * 0.08
    return { x0: x0 - px, x1: x1 + px, y0: y0 - py, y1: y1 + py }
  }, [points, curves, bands, markers, hline])

  const X = (x) => PAD.left + ((x - dom.x0) / (dom.x1 - dom.x0)) * plotW
  const Y = (y) => PAD.top + plotH - ((y - dom.y0) / (dom.y1 - dom.y0)) * plotH
  const xt = niceTicks(dom.x0, dom.x1, Math.max(3, Math.floor(plotW / 90)))
  const yt = niceTicks(dom.y0, dom.y1, Math.max(3, Math.floor(plotH / 52)))

  const path = (pts) => pts.filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y))
    .map(([x, y], i) => `${i ? 'L' : 'M'}${X(x).toFixed(1)},${Y(y).toFixed(1)}`).join(' ')

  const onMove = (e) => {
    const r = svgRef.current.getBoundingClientRect()
    const px = ((e.clientX - r.left) / r.width) * W
    const py = ((e.clientY - r.top) / r.height) * H
    let best = null
    let bd = 26 * 26
    points.forEach((p, i) => {
      const d = (X(p.x) - px) ** 2 + (Y(p.y) - py) ** 2
      if (d < bd) { bd = d; best = i }
    })
    setHover(best)
  }

  const hp = hover !== null ? points[hover] : null
  const fmtN = (v) => (Math.abs(v) >= 1000 ? v.toFixed(1) : Number(v.toPrecision(5)).toString())

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${W} ${H}`}
      className="dn-chart"
      role="img"
      aria-label={label}
      onPointerMove={onMove}
      onPointerLeave={() => setHover(null)}
    >
      {/* Cuadrícula y ejes */}
      {yt.ticks.map((v) => (
        <g key={`y${v}`}>
          <line x1={PAD.left} x2={PAD.left + plotW} y1={Y(v)} y2={Y(v)} stroke="rgba(255,255,255,0.07)" />
          <text x={PAD.left - 10} y={Y(v) + 4.5} textAnchor="end" fontSize="13" fill="#a4a4c2"
            fontFamily="Inter, system-ui, sans-serif">{minus(v.toFixed(yt.dec))}</text>
        </g>
      ))}
      {xt.ticks.map((v) => (
        <g key={`x${v}`}>
          <line x1={X(v)} x2={X(v)} y1={PAD.top} y2={PAD.top + plotH} stroke="rgba(255,255,255,0.05)" />
          <line x1={X(v)} x2={X(v)} y1={PAD.top + plotH} y2={PAD.top + plotH + 5} stroke="#7878a0" />
          <text x={X(v)} y={PAD.top + plotH + 22} textAnchor="middle" fontSize="13" fill="#a4a4c2"
            fontFamily="Inter, system-ui, sans-serif">{minus(v.toFixed(xt.dec))}</text>
        </g>
      ))}
      <line x1={PAD.left} x2={PAD.left + plotW} y1={PAD.top + plotH} y2={PAD.top + plotH} stroke="#7878a0" />
      <line x1={PAD.left} x2={PAD.left} y1={PAD.top} y2={PAD.top + plotH} stroke="#7878a0" />

      {hline !== null && (
        <line x1={PAD.left} x2={PAD.left + plotW} y1={Y(hline)} y2={Y(hline)}
          stroke="rgba(236,220,170,0.55)" strokeDasharray="6 5" />
      )}

      {/* Bandas */}
      {bands.map((b, i) => (
        <path key={`b${i}`} className="dn-fade"
          d={`${path(b.upper)} ${path([...b.lower].reverse()).replace('M', 'L')} Z`}
          fill={b.color || 'rgba(202,189,253,0.16)'} stroke="none" />
      ))}

      {/* Curvas y rectas */}
      {curves.map((c, i) => (
        <path key={`c${i}`} className={c.dash ? 'dn-fade' : 'dn-curve'} d={path(c.pts)} pathLength="1" fill="none"
          stroke={c.color || '#ecdcaa'} strokeWidth={c.width || 2.6} strokeLinecap="round" strokeLinejoin="round"
          strokeDasharray={c.dash || undefined}
          style={c.dash ? undefined : { filter: 'drop-shadow(0 0 7px rgba(236,220,170,0.45))' }} />
      ))}

      {/* Puntos */}
      {points.map((p, i) => (
        <circle key={i} className="dn-fade" cx={X(p.x)} cy={Y(p.y)} r={hover === i ? 7 : 5}
          fill={dotColor} fillOpacity="0.88" stroke={hover === i ? '#fff' : 'rgba(8,8,26,0.7)'} strokeWidth="1.5" />
      ))}

      {/* Marcadores destacados */}
      {markers.map((m, i) => (
        <g key={`m${i}`} className="dn-fade">
          <line x1={X(m.x)} x2={X(m.x)} y1={Y(m.y)} y2={PAD.top + plotH} stroke={m.color || '#ecdcaa'} strokeDasharray="4 4" opacity="0.7" />
          <circle cx={X(m.x)} cy={Y(m.y)} r="7.5" fill={m.color || '#ecdcaa'} stroke="#08081a" strokeWidth="2" />
          {m.label && (
            <text x={Math.min(X(m.x) + 12, W - 12)} y={Y(m.y) - 12} textAnchor={X(m.x) > W - 150 ? 'end' : 'start'}
              fontSize="13.5" fontWeight="700" fill={m.color || '#ecdcaa'} fontFamily="Inter, system-ui, sans-serif"
              transform={X(m.x) > W - 150 ? `translate(-24 0)` : undefined}>
              {m.label}
            </text>
          )}
        </g>
      ))}

      {/* Títulos de ejes */}
      <text x={PAD.left + plotW / 2} y={H - 10} textAnchor="middle" fontSize="14" fill="#b9b9d3"
        fontFamily="Inter, system-ui, sans-serif">{xLabel}</text>
      <text transform={`translate(16 ${PAD.top + plotH / 2}) rotate(-90)`} textAnchor="middle" fontSize="14" fill="#b9b9d3"
        fontFamily="Inter, system-ui, sans-serif">{yLabel}</text>

      {hp && (
        <g pointerEvents="none">
          {(() => {
            const tw = 190
            const tx = Math.min(Math.max(X(hp.x) - tw / 2, 6), W - tw - 6)
            const ty = Math.max(Y(hp.y) - 46, 4)
            return (
              <g transform={`translate(${tx}, ${ty})`}>
                <rect width={tw} height="28" rx="14" fill="rgba(20,20,44,0.94)" stroke="rgba(255,255,255,0.22)" />
                <text x={tw / 2} y="18.5" textAnchor="middle" fill="#f6f6fc" fontSize="13"
                  fontFamily="Inter, system-ui, sans-serif">
                  {hp.tip || `${fmtN(hp.x)}, ${fmtN(hp.y)}`}
                </text>
              </g>
            )
          })()}
        </g>
      )}
    </svg>
  )
}
