// ─────────────────────────────────────────────────────────────
// expr.js — Evaluador seguro de expresiones numéricas (sin eval)
// Admite: números, pi / π, e, + − * / ^, paréntesis, sqrt(), abs(), sin()/sen(),
// cos(), tan(), exp(), ln() y variables opcionales (x, a…),
// y multiplicación implícita (2pi, 3(1+2), pi/2).
// ─────────────────────────────────────────────────────────────

const FUNCS = {
  sqrt: Math.sqrt, abs: Math.abs, sin: Math.sin, sen: Math.sin, cos: Math.cos,
  tan: Math.tan, exp: Math.exp, ln: Math.log,
}
const CONSTS = { pi: Math.PI, π: Math.PI, e: Math.E }

function tokenize(src) {
  const tokens = []
  const re = /\s*(?:(\d+\.?\d*|\.\d+)|([A-Za-zπ]+)|([+\-*/^()]))/y
  let pos = 0
  const s = src.replace(/,/g, '.').replace(/[−–]/g, '-').replace(/[×·]/g, '*').replace(/÷/g, '/')
  while (pos < s.length) {
    if (/^\s*$/.test(s.slice(pos))) break
    re.lastIndex = pos
    const m = re.exec(s)
    if (!m) throw new Error(`Carácter no válido cerca de "${s.slice(pos).trim()[0]}"`)
    if (m[1] !== undefined) tokens.push({ t: 'num', v: parseFloat(m[1]) })
    else if (m[2] !== undefined) tokens.push({ t: 'id', v: m[2].toLowerCase() === 'π' ? 'π' : m[2].toLowerCase() })
    else tokens.push({ t: 'op', v: m[3] })
    pos = re.lastIndex
  }
  return tokens
}

// `vars` permite variables (p. ej. { x: 1, a: 2 }). Devuelve { value } o { error }
export function evalExpr(src, vars = {}) {
  try {
    const text = String(src ?? '').trim()
    if (text === '') return { error: 'vacío' }
    const tk = tokenize(text)
    let i = 0
    const peek = () => tk[i]
    const take = () => tk[i++]

    function primary() {
      const t = take()
      if (!t) throw new Error('Expresión incompleta')
      if (t.t === 'num') return t.v
      if (t.t === 'id') {
        if (t.v in FUNCS) {
          const o = take()
          if (!o || o.v !== '(') throw new Error(`Falta "(" después de ${t.v}`)
          const v = add()
          const c = take()
          if (!c || c.v !== ')') throw new Error('Falta ")"')
          return FUNCS[t.v](v)
        }
        if (Object.hasOwn(vars, t.v)) return vars[t.v]
        if (t.v in CONSTS) return CONSTS[t.v]
        const extra = Object.keys(vars).length ? `, ${Object.keys(vars).join(', ')}, sin, cos, exp; escribe a*x con *` : ''
        throw new Error(`"${t.v}" no se reconoce (usa pi, e, sqrt o abs${extra})`)
      }
      if (t.v === '(') {
        const v = add()
        const c = take()
        if (!c || c.v !== ')') throw new Error('Falta ")"')
        return v
      }
      if (t.v === '-') return -power()
      if (t.v === '+') return power()
      throw new Error(`Símbolo inesperado "${t.v}"`)
    }
    function power() {
      const base = primary()
      if (peek() && peek().v === '^') {
        take()
        return base ** unaryExp()
      }
      return base
    }
    function unaryExp() {
      if (peek() && peek().v === '-') { take(); return -unaryExp() }
      return power()
    }
    function mul() {
      let v = power()
      for (;;) {
        const t = peek()
        if (t && t.t === 'op' && (t.v === '*' || t.v === '/')) {
          take()
          const r = power()
          v = t.v === '*' ? v * r : v / r
        } else if (t && (t.t === 'num' || t.t === 'id' || (t.t === 'op' && t.v === '('))) {
          v *= power() // multiplicación implícita: 2pi, 3(1+2)
        } else return v
      }
    }
    function add() {
      let v = mul()
      for (;;) {
        const t = peek()
        if (t && t.t === 'op' && (t.v === '+' || t.v === '-')) {
          take()
          const r = mul()
          v = t.v === '+' ? v + r : v - r
        } else return v
      }
    }
    const value = add()
    if (i < tk.length) throw new Error(`Sobra "${tk[i].v}"`)
    if (!Number.isFinite(value)) throw new Error('El resultado no es un número finito')
    return { value }
  } catch (e) {
    return { error: e.message }
  }
}
