import {
  describe,
  expect,
  it,
} from 'vitest'

import type {
  PaymentLine,
} from '../../domain/payments'

import {
  generatePaymentCSV,
  getPaymentExportFileName,
  createPaymentExport,
} from './paymentExporter'

function createPaymentLine(
  overrides: Partial<PaymentLine> = {}
): PaymentLine {
  return {
    id: 'PAY-TEST-001',

    assistantId: 'AST-001',
    assistantName: 'Ana Vargas',

    category: 'A',
    studentId: '2026000002',
    hourlyRate: 1200,
    surchargePercentage: 25,

    regularMinutes: 720,
    surchargeMinutes: 0,
    unpaidMinutes: 30,

    regularAmount: 14400,
    surchargeAmount: 0,

    totalAmount: 14400,

    ...overrides,
  }
}

describe('CU3 - Exportación de liquidaciones', () => {
  // T01

  it('genera correctamente el nombre del archivo', () => {
    expect(
      getPaymentExportFileName(
        2026,
        10
      )
    ).toBe(
      'compulab-liquidacion-2026-10.csv'
    )
  })

  // T02

  it('utiliza dos dígitos para el mes', () => {
    expect(
      getPaymentExportFileName(
        2026,
        1
      )
    ).toBe(
      'compulab-liquidacion-2026-01.csv'
    )
  })

  // T03

  it('incluye todos los encabezados requeridos por el formato del prototipo', () => {
    const csv = generatePaymentCSV(
      2026,
      10,
      []
    )

    const headers = csv.trim().split(',')

    expect(headers).toEqual('periodo,carne,nombre,categoria,horas_regulares,horas_con_recargo,horas_sobre_tope_sin_pago,tarifa_hora_crc,porcentaje_recargo,monto_pagar_crc'.split(','))
  })

  // T04

  it('exporta correctamente los datos de un asistente', () => {
    const csv = generatePaymentCSV(
      2026,
      10,
      [
        createPaymentLine(),
      ]
    )

    expect(csv).toContain(
      '2026-10,2026000002,Ana Vargas,CATEGORIA_1,12.00,0.00,0.50,1200.00,25.00,14400.00'
    )
  })

  // T05

  it('incluye las horas ordinarias y con recargo', () => {
    const csv = generatePaymentCSV(
      2026,
      10,
      [
        createPaymentLine({
          regularMinutes: 60,
          surchargeMinutes: 120,
          unpaidMinutes: 30,
          regularAmount: 1200,
          surchargeAmount: 3000,
          totalAmount: 4200,
        }),
      ]
    )

    expect(csv).toContain(
      '2026-10,2026000002,Ana Vargas,CATEGORIA_1,1.00,2.00,0.50,1200.00,25.00,4200.00'
    )
  })

  // T06

  it('preserva nombres que contienen tildes', () => {
    const csv = generatePaymentCSV(
      2026,
      10,
      [
        createPaymentLine({
          assistantName: 'María Jiménez',
        }),
      ]
    )

    expect(csv).toContain(
      'María Jiménez'
    )
  })

  // T07

  it('escapa correctamente nombres que contienen comas', () => {
    const csv = generatePaymentCSV(
      2026,
      10,
      [
        createPaymentLine({
          assistantName: 'Vargas, Ana',
        }),
      ]
    )

    expect(csv).toContain(
      '"Vargas, Ana"'
    )
  })

  // T08

  it('escapa correctamente las comillas dobles', () => {
    const csv = generatePaymentCSV(
      2026,
      10,
      [
        createPaymentLine({
          assistantName: 'Ana "María" Vargas',
        }),
      ]
    )

    expect(csv).toContain(
      '"Ana ""María"" Vargas"'
    )
  })

  // T09

  it('protege contra la interpretación de fórmulas en campos de texto', () => {
    const csv = generatePaymentCSV(
      2026,
      10,
      [
        createPaymentLine({
          assistantName: '=1+1',
        }),
      ]
    )

    expect(csv).toContain(
      `'=1+1`
    )
  })

  // T10

  it('ordena los registros por carné', () => {
    const csv = generatePaymentCSV(
      2026,
      10,
      [
        createPaymentLine({
          assistantId: 'AST-005', studentId: '2026000005',
        }),

        createPaymentLine({
          assistantId: 'AST-001', studentId: '2026000001',
        }),
      ]
    )

    expect(
      csv.indexOf('2026000001')
    ).toBeLessThan(
      csv.indexOf('2026000005')
    )
  })

  // T11

  it('produce una exportación determinista', () => {
    const first = createPaymentLine({
      assistantId: 'AST-001',
    })

    const second = createPaymentLine({
      assistantId: 'AST-002', studentId: '2026000003',
    })

    expect(
      generatePaymentCSV(
        2026,
        10,
        [first, second]
      )
    ).toBe(
      generatePaymentCSV(
        2026,
        10,
        [second, first]
      )
    )
  })

  // T12

  it('utiliza saltos de línea LF', () => {
    const csv = generatePaymentCSV(
      2026,
      10,
      [
        createPaymentLine(),
      ]
    )

    expect(csv).toContain('\n')

    expect(csv.endsWith('\n')).toBe(true)
  })

  // T13

  it('rechaza valores numéricos no finitos', () => {
    expect(() =>
      generatePaymentCSV(
        2026,
        10,
        [
          createPaymentLine({
            totalAmount: NaN,
          }),
        ]
      )
    ).toThrow(RangeError)
  })

  // T14

  it('genera un CSV vacío con sus encabezados', () => {
    const csv = generatePaymentCSV(
      2026,
      10,
      []
    )

    expect(
      csv.trim().split('\n')
    ).toHaveLength(1)
  })

  // T15

  it('genera el archivo con el tipo de contenido correcto', () => {
    const result = createPaymentExport(
      2026,
      10,
      [
        createPaymentLine(),
      ]
    )

    expect(result.fileName).toBe(
      'compulab-liquidacion-2026-10.csv'
    )

    expect(result.mimeType).toBe(
      'text/csv;charset=utf-8'
    )

    expect(result.content).toContain(
      '2026000002'
    )
  })

  // T16

  it('no modifica las líneas originales al generar el CSV', () => {
    const lines = [
      createPaymentLine({
        assistantId: 'AST-005', studentId: '2026000005',
      }),

      createPaymentLine({
        assistantId: 'AST-001',
      }),
    ]

    const originalLines =
      structuredClone(lines)

    generatePaymentCSV(
      2026,
      10,
      lines
    )

    expect(lines).toEqual(originalLines)
  })
})
