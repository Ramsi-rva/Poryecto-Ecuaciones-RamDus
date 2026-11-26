import { describe, it, expect } from 'vitest'
import { simpleRegression, predictSimple, inverseSimple, multipleRegression, parseTable } from './regression'
import { sampleSizeMean, sampleSizeProp } from './muestra'

const close = (a, b, tol = 1e-6) => expect(Math.abs(a - b)).toBeLessThan(tol)

describe('regresión simple (contra scipy)', () => {
  const x = [1, 2, 3, 4, 5, 6, 7, 8]
  const y = [2.1, 3.9, 6.2, 7.8, 10.1, 12.2, 13.8, 16.1]
  const r = simpleRegression(x, y, 0.05)
  it('coeficientes, R², error estándar y p', () => {
    close(r.b0, 0.0357142857142847)
    close(r.b1, 1.9976190476190478)
    close(r.r2, 0.9988392866011391)
    close(r.seB1, 0.02780044426688155)
    close(r.s, 0.18016747059421495)
    close(r.seB0, 0.14038536208101496)
    expect(r.pB1).toBeLessThan(1e-8)
    close(r.F, 5163.234718827362, 1e-3)
  })
  it('predicción e intervalos en x = 4.5', () => {
    const p = predictSimple(r, 4.5)
    close(p.yh, 9.025)
    close(p.ci[0], 8.869134602185532)
    close(p.ci[1], 9.180865397814468)
    close(p.pi[0], 8.557403806556595)
  })
  it('rechaza X constante y pocos datos', () => {
    expect(simpleRegression([1, 1, 1], [1, 2, 3]).error).toBeTruthy()
    expect(simpleRegression([1, 2], [1, 2]).error).toBeTruthy()
  })
})

describe('regresión múltiple (contra numpy)', () => {
  const X = [[2, 5], [3, 4], [4, 7], [5, 6], [6, 9], [7, 8], [8, 12], [9, 10], [10, 13], [11, 15]]
  const y = [8, 9, 14, 15, 20, 21, 28, 27, 33, 38]
  const r = multipleRegression(X, y, 0.05)
  it('coeficientes, errores y t', () => {
    close(r.beta[0], -2.1556985294117643)
    close(r.beta[1], 1.854871323529413)
    close(r.beta[2], 1.280790441176471)
    close(r.se[0], 0.3373472010782378)
    close(r.t[1], 15.089311954289677, 1e-5)
    close(r.p_t[0], 0.0003707426119928108, 1e-8)
  })
  it('R², R² ajustada, F y s', () => {
    close(r.r2, 0.9989253717806301)
    close(r.r2adj, 0.9986183351465244)
    close(r.F, 3253.4403417048024, 1e-3)
    close(r.s, 0.3750175065941593)
  })
  it('detecta colinealidad perfecta', () => {
    const Xc = X.map(([a]) => [a, 2 * a])
    expect(multipleRegression(Xc, y).error).toMatch(/colinealidad/)
  })
})

describe('tamaño de muestra', () => {
  it('media con σ conocida: (1.96·10/2)² → 97', () => {
    const r = sampleSizeMean({ sd: 10, E: 2, conf: 0.95, known: true })
    close(r.n0, 96.03647051735311, 1e-6)
    expect(r.n).toBe(97)
  })
  it('media con s (t iterada) → 99', () => {
    expect(sampleSizeMean({ sd: 10, E: 2, conf: 0.95, known: false }).n).toBe(99)
  })
  it('proporción p = 0.5, E = 0.05 → 385 y con N = 2000 → 323', () => {
    expect(sampleSizeProp({ p: 0.5, E: 0.05, conf: 0.95 }).n).toBe(385)
    expect(sampleSizeProp({ p: 0.5, E: 0.05, conf: 0.95, N: 2000 }).n).toBe(323)
  })
})

describe('parseTable', () => {
  it('lee encabezado y filas con tab o coma', () => {
    const t = parseTable('x\ty\n1\t2\n3,4')
    expect(t.headers).toEqual(['x', 'y'])
    expect(t.rows).toEqual([[1, 2], [3, 4]])
  })
  it('avisa de números inválidos y columnas desiguales', () => {
    expect(parseTable('1 2\n3 a').error).toMatch(/Línea 2/)
    expect(parseTable('1 2\n3').error).toMatch(/columnas/)
  })
})

// Casos del libro de Excel de la clase (Regresión lineal 2)
describe('casos del Excel de clase', () => {
  it('botes: capacidad vs. precio', () => {
    const x = [4, 4, 4, 3, 2.5, 4, 3, 2, 3]
    const y = [1595, 1399, 1890, 795, 600, 1995, 1205, 583, 1048]
    const r = simpleRegression(x, y, 0.05)
    close(r.b1, 638.7560975609756)
    close(r.b0, -859.2560975609758)
    close(r.r2, 0.8369110245603536)
    close(r.r2adj, 0.8136125994975472)
    close(r.s, 227.47274600315535, 1e-6)
    close(r.F, 35.92135615623179, 1e-6)
    close(r.fCrit, 5.591447851220738, 1e-6)
    close(r.pF, 0.0005458172035997166, 1e-9)
    close(r.seB0, 357.4661788586293, 1e-6)
    close(r.pB0, 0.04720599802618101, 1e-8)
    close(r.ciB1[0], 386.74432088906883, 1e-5)
    close(r.ciB1[1], 890.7678742328824, 1e-5)
    close(predictSimple(r, 3).yh, 1057.012195121951, 1e-6)
  })
  it('restaurante: publicidad vs. ingresos', () => {
    const r = simpleRegression([1, 2, 4, 6, 10, 14, 20], [19, 32, 44, 40, 52, 53, 54], 0.05)
    close(r.b1, 1.5474777448071215)
    close(r.b0, 29.399109792284868)
    close(r.r2, 0.6903418681923985)
    close(r.pF, 0.020582051444556774, 1e-9)
    close(r.fCrit, 6.607890973703368, 1e-6)
  })
  it('calibración 11.4 y estimación inversa de x', () => {
    const x = [10, 10, 10, 10, 10, 50, 50, 50, 50, 50]
    const y = [13, 18, 16, 15, 20, 86, 90, 88, 88, 92]
    const r = simpleRegression(x, y, 0.05)
    close(r.b1, 1.81)
    close(r.b0, -1.7, 1e-9)
    close(inverseSimple(r, 54), 30.773480662983427, 1e-9)
    close(r.F, 2096.703999999847, 1e-3)
  })
})
