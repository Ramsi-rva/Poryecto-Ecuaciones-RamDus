import { describe, it, expect } from 'vitest'
import { evalExpr } from './expr'
import {
  definirFuncion, coeficientes, sumaParcial, valorF, errorRMS, simetria, fmtPi, fmtNum,
} from './fourier'

const close = (a, b, tol = 1e-9) => expect(Math.abs(a - b)).toBeLessThan(tol)
const fila = (x1, x2, c) => ({ x1, x2, c })

describe('evalExpr', () => {
  it('constantes, fracciones y multiplicación implícita', () => {
    close(evalExpr('pi/2').value, Math.PI / 2)
    close(evalExpr('-pi').value, -Math.PI)
    close(evalExpr('2pi').value, 2 * Math.PI)
    close(evalExpr('3(1+2)').value, 9)
    close(evalExpr('1/2 + 1/4').value, 0.75)
    close(evalExpr('2^3').value, 8)
    close(evalExpr('-2^2').value, -4)
    close(evalExpr('sqrt(9)').value, 3)
    close(evalExpr('0,5').value, 0.5)
    close(evalExpr('π/4').value, Math.PI / 4)
  })
  it('rechaza lo que no es una expresión válida', () => {
    expect(evalExpr('').error).toBeTruthy()
    expect(evalExpr('2+').error).toBeTruthy()
    expect(evalExpr('foo').error).toBeTruthy()
    expect(evalExpr('1/0').error).toBeTruthy()
    expect(evalExpr('alert(1)').error).toBeTruthy()
    expect(evalExpr('(1+2').error).toBeTruthy()
  })
})

describe('definirFuncion', () => {
  it('valida traslapes, límites y orden', () => {
    expect(definirFuncion('-pi', 'pi', [fila('-pi', '1', '1'), fila('0', 'pi', '2')]).error).toMatch(/traslapan/)
    expect(definirFuncion('-pi', 'pi', [fila('-pi', '4', '1')]).error).toMatch(/fuera/)
    expect(definirFuncion('pi', '-pi', [fila('0', '1', '1')]).error).toBeTruthy()
    expect(definirFuncion('0', '1', []).error).toMatch(/al menos un tramo/)
    expect(definirFuncion('0', '1', [fila('0.5', '0.2', '1')]).error).toMatch(/mayor/)
  })
  it('ordena los tramos y calcula T, L, ω', () => {
    const d = definirFuncion('-pi', 'pi', [fila('0', 'pi', '1'), fila('-pi', '0', '-1')])
    close(d.T, 2 * Math.PI)
    close(d.L, Math.PI)
    close(d.w, 1)
    expect(d.tramos[0].c).toBe(-1)
  })
})

describe('coeficientes de la onda cuadrada (−1 en (−π,0), 1 en (0,π))', () => {
  const d = definirFuncion('-pi', 'pi', [fila('-pi', '0', '-1'), fila('0', 'pi', '1')])
  const c = coeficientes(d, 9)
  it('a₀ = 0, aₙ = 0, bₙ = 4/(nπ) para n impar y 0 para n par', () => {
    close(c.a0, 0)
    for (let n = 1; n <= 9; n++) {
      close(c.an[n], 0)
      close(c.bn[n], n % 2 ? 4 / (n * Math.PI) : 0)
    }
  })
  it('simetría: función impar (todos los aₙ = 0)', () => {
    const s = simetria(c, 9)
    expect(s.anCero).toBe(true)
    expect(s.bnCero).toBe(false)
  })
  it('S_N converge a f lejos de los saltos', () => {
    const big = coeficientes(d, 200)
    close(sumaParcial(d, big, 200, Math.PI / 2), 1, 5e-3)
    close(sumaParcial(d, big, 200, -Math.PI / 2), -1, 5e-3)
    close(sumaParcial(d, big, 200, 0), 0, 1e-9) // en el salto: promedio
  })
})

describe('contra integración numérica (periodo no simétrico, tramos desiguales)', () => {
  const d = definirFuncion('0', '3', [fila('0', '1', '2'), fila('1', '2', '-1'), fila('2', '3', '0.5')])
  const N = 7
  const c = coeficientes(d, N)
  // Integración por punto medio con muchos subintervalos
  const M = 600000
  const h = d.T / M
  const num = { a0: 0, an: Array(N + 1).fill(0), bn: Array(N + 1).fill(0) }
  for (let i = 0; i < M; i++) {
    const x = d.a + (i + 0.5) * h
    const f = valorF(d, x)
    num.a0 += f * h
    for (let n = 1; n <= N; n++) {
      num.an[n] += f * Math.cos(n * d.w * x) * h
      num.bn[n] += f * Math.sin(n * d.w * x) * h
    }
  }
  it('a₀, aₙ y bₙ coinciden con (2/T)∫…', () => {
    close(c.a0, (2 / d.T) * num.a0, 1e-6)
    for (let n = 1; n <= N; n++) {
      close(c.an[n], (2 / d.T) * num.an[n], 1e-5)
      close(c.bn[n], (2 / d.T) * num.bn[n], 1e-5)
    }
  })
  it('convención "a₀" (promedio) = la mitad de a₀', () => {
    const c2 = coeficientes(d, N, false)
    close(c2.a0, c.a0 / 2)
    close(sumaParcial(d, c2, N, 0.7), sumaParcial(d, c, N, 0.7))
  })
  it('error RMS de Parseval = error medido', () => {
    let e2 = 0
    for (let i = 0; i < 20000; i++) {
      const x = d.a + ((i + 0.5) * d.T) / 20000
      e2 += (valorF(d, x) - sumaParcial(d, c, N, x)) ** 2
    }
    close(errorRMS(d, c, N), Math.sqrt(e2 / 20000), 1e-3)
  })
})

describe('periodicidad y formato', () => {
  const d = definirFuncion('-pi', 'pi', [fila('-pi', '0', '-1'), fila('0', 'pi', '1')])
  it('valorF repite con periodo T', () => {
    expect(valorF(d, 1)).toBe(1)
    expect(valorF(d, 1 + 2 * Math.PI)).toBe(1)
    expect(valorF(d, -1 - 4 * Math.PI)).toBe(-1)
  })
  it('fmtPi y fmtNum', () => {
    expect(fmtPi(Math.PI)).toBe('π')
    expect(fmtPi(-Math.PI / 2)).toBe('−π/2')
    expect(fmtPi(3 * Math.PI / 4)).toBe('3π/4')
    expect(fmtPi(2)).toBe('2')
    expect(fmtNum(1.27323954)).toBe('1.2732')
    expect(fmtNum(-1e-14)).toBe('0')
  })
})
