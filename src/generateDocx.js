import {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  AlignmentType, BorderStyle, WidthType, ShadingType, VerticalAlign,
  HeadingLevel
} from 'docx'
import { saveAs } from 'file-saver'

const UNIT_MAP = {
  1: 'metro', 2: 'Yarda', 6: 'milímetro', 9: 'km²', 10: 'Hectárea',
  13: 'mt2', 15: 'Vara cuadrada', 18: 'metro cúbico', 20: 'Barril',
  22: 'Galón', 23: 'Litro', 24: 'Botella', 26: 'Mililitro', 30: 'Tonelada',
  32: 'Quintal', 33: 'Arroba', 34: 'kilogramo', 36: 'Libra', 37: 'Onza troy',
  38: 'Onza', 39: 'Gramo', 40: 'Miligramo', 42: 'Megawatt', 43: 'Kilowatt',
  44: 'Watt', 45: 'Megavoltio-amperio', 46: 'Kilovoltio-amperio',
  47: 'Voltio-amperio', 49: 'Gigawatt-hora', 50: 'Megawatt-hora',
  51: 'Kilowatt-hora', 52: 'Watt-hora', 53: 'Kilovoltio', 54: 'Voltio',
  55: 'Millar', 56: 'Medio millar', 57: 'Ciento', 58: 'Docena',
  59: 'Unidad', 99: 'Otra',
}

function fmtCurrency(val) {
  return `$${Number(val).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function fmtDate(dateStr) {
  // "2026-03-04" → "04/03/2026"
  if (!dateStr) return ''
  const [y, m, d] = dateStr.split('-')
  return `${d}/${m}/${y}`
}

// Parse observations to extract project, house, polygon
function parseObservaciones(obs) {
  if (!obs) return { proyecto: '', vivienda: '', poligono: '' }
  // "poligono B, casa A36, modulo 34"
  const polyMatch = obs.match(/poligono\s+([A-Z0-9]+)/i)
  const casaMatch = obs.match(/casa\s+([A-Z0-9]+)/i)
  const moduloMatch = obs.match(/modulo\s+(\d+)/i)
  return {
    poligono: polyMatch ? polyMatch[1] : '',
    vivienda: casaMatch ? casaMatch[1] : '',
    modulo: moduloMatch ? moduloMatch[1] : '',
  }
}

const bold = { bold: true }
const fontAptos = { font: 'Aptos Black' }
const fontTimes = { font: 'Times New Roman' }
const fontAbadi = { font: 'Abadi Extra Light' }

const cellBorder = {
  top: { style: BorderStyle.SINGLE, size: 4, color: '000000' },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: '000000' },
  left: { style: BorderStyle.SINGLE, size: 4, color: '000000' },
  right: { style: BorderStyle.SINGLE, size: 4, color: '000000' },
}

const noBorder = {
  top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
}

const headerShading = { fill: 'D9D9D9', type: ShadingType.CLEAR }

function makeHeaderCell(text, width, span = 1, rowspan = false) {
  return new TableCell({
    width: { size: width, type: WidthType.DXA },
    ...(span > 1 ? { columnSpan: span } : {}),
    verticalAlign: VerticalAlign.CENTER,
    shading: headerShading,
    borders: cellBorder,
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [new TextRun({ text, ...bold, ...fontTimes, size: 20 })]
      })
    ]
  })
}

function makeCell(text, width, opts = {}) {
  const { align = AlignmentType.LEFT, bold: isBold = false, shading: shade = null } = opts
  return new TableCell({
    width: { size: width, type: WidthType.DXA },
    verticalAlign: VerticalAlign.CENTER,
    borders: cellBorder,
    ...(shade ? { shading: shade } : {}),
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    children: [
      new Paragraph({
        alignment: align,
        children: [new TextRun({ text: String(text || ''), ...fontTimes, size: 20, ...(isBold ? bold : {}) })]
      })
    ]
  })
}

function makeEmptyRow(cols) {
  return new TableRow({
    height: { value: 350 },
    children: cols.map(w => new TableCell({
      width: { size: w, type: WidthType.DXA },
      borders: cellBorder,
      margins: { top: 60, bottom: 60, left: 100, right: 100 },
      children: [new Paragraph({ children: [new TextRun('')] })]
    }))
  })
}

export async function generateCotizacion(data) {
  const { identificacion, emisor, receptor, cuerpoDocumento, resumen, extension } = data

  const cliente = (receptor.nombre || '').trim().toUpperCase()
  const fecha = fmtDate(identificacion.fecEmi)
  const direccion = (receptor.direccion?.complemento || '').replace(/\n/g, ' ').trim()
  const { poligono, vivienda, modulo } = parseObservaciones(extension?.observaciones)
  const total = resumen.totalPagar
  const items = cuerpoDocumento || []

  // Column widths (DXA) — total ~10200
  const COL = { desc: 5600, cant: 1500, uni: 1400, total: 1700 }
  const TABLE_W = COL.desc + COL.cant + COL.uni + COL.total

  // ── HEADER ROWS ──────────────────────────────────────────────
  const headerRow1 = new TableRow({
    height: { value: 450 },
    children: [
      makeHeaderCell('DESCRIPCIÓN', COL.desc),
      makeHeaderCell('CANTIDAD', COL.cant),
      makeHeaderCell('PRECIO', COL.uni + COL.total, 2),
    ]
  })

  const headerRow2 = new TableRow({
    height: { value: 350 },
    children: [
      // description col — empty (continuation of merge visual)
      new TableCell({
        width: { size: COL.desc, type: WidthType.DXA },
        shading: headerShading,
        borders: cellBorder,
        margins: { top: 40, bottom: 40, left: 100, right: 100 },
        children: [new Paragraph({ children: [new TextRun('')] })]
      }),
      new TableCell({
        width: { size: COL.cant, type: WidthType.DXA },
        shading: headerShading,
        borders: cellBorder,
        margins: { top: 40, bottom: 40, left: 100, right: 100 },
        children: [new Paragraph({ children: [new TextRun('')] })]
      }),
      makeHeaderCell('UNIDAD', COL.uni),
      makeHeaderCell('TOTAL', COL.total),
    ]
  })

  // ── PROJECT TITLE ROW ─────────────────────────────────────────
  const projectLabel = `Casa ${vivienda} ${poligono ? `- Polígono ${poligono}` : ''}`.trim()
  const projectRow = new TableRow({
    height: { value: 400 },
    children: [
      new TableCell({
        width: { size: TABLE_W, type: WidthType.DXA },
        columnSpan: 4,
        borders: cellBorder,
        margins: { top: 60, bottom: 60, left: 120, right: 120 },
        children: [
          new Paragraph({
            children: [new TextRun({ text: projectLabel, ...bold, ...fontTimes, size: 20 })]
          })
        ]
      })
    ]
  })

  // ── ITEM ROWS ─────────────────────────────────────────────────
  const itemRows = items.map(item => {
    const unit = UNIT_MAP[item.uniMedida] || 'Unidad'
    const cantText = `${item.cantidad} ${unit}`
    return new TableRow({
      height: { value: 380 },
      children: [
        makeCell(item.descripcion, COL.desc, { bold: true }),
        makeCell(cantText, COL.cant, { align: AlignmentType.CENTER, bold: true }),
        makeCell(fmtCurrency(item.precioUni), COL.uni, { align: AlignmentType.CENTER, bold: true }),
        makeCell(fmtCurrency(item.ventaGravada), COL.total, { align: AlignmentType.CENTER, bold: true }),
      ]
    })
  })

  // ── 3 EMPTY ROWS ─────────────────────────────────────────────
  const emptyRows = [0, 1, 2].map(() => makeEmptyRow([COL.desc, COL.cant, COL.uni, COL.total]))

  // ── SUBTOTAL ROW ──────────────────────────────────────────────
  const subtotalRow = new TableRow({
    height: { value: 380 },
    children: [
      new TableCell({
        width: { size: COL.desc + COL.cant, type: WidthType.DXA },
        columnSpan: 2,
        borders: cellBorder,
        margins: { top: 60, bottom: 60, left: 100, right: 100 },
        children: [new Paragraph({ children: [new TextRun('')] })]
      }),
      makeCell('TOTAL', COL.uni, { align: AlignmentType.CENTER, bold: true }),
      makeCell(fmtCurrency(total), COL.total, { align: AlignmentType.CENTER, bold: true }),
    ]
  })

  // ── TOTAL GENERAL ROW ─────────────────────────────────────────
  const totalGeneralRow = new TableRow({
    height: { value: 420 },
    children: [
      new TableCell({
        width: { size: COL.desc + COL.cant, type: WidthType.DXA },
        columnSpan: 2,
        borders: cellBorder,
        shading: { fill: 'D9D9D9', type: ShadingType.CLEAR },
        margins: { top: 60, bottom: 60, left: 120, right: 120 },
        children: [
          new Paragraph({
            children: [new TextRun({ text: 'TOTAL GENERAL', ...bold, ...fontTimes, size: 20 })]
          })
        ]
      }),
      new TableCell({
        width: { size: COL.uni + COL.total, type: WidthType.DXA },
        columnSpan: 2,
        borders: cellBorder,
        shading: { fill: 'D9D9D9', type: ShadingType.CLEAR },
        margins: { top: 60, bottom: 60, left: 100, right: 100 },
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ text: fmtCurrency(total), ...bold, ...fontTimes, size: 20 })]
          })
        ]
      }),
    ]
  })

  const mainTable = new Table({
    width: { size: TABLE_W, type: WidthType.DXA },
    columnWidths: [COL.desc, COL.cant, COL.uni, COL.total],
    rows: [
      headerRow1,
      headerRow2,
      projectRow,
      ...itemRows,
      ...emptyRows,
      subtotalRow,
      totalGeneralRow,
    ]
  })

  // ── NOTA / DESCRIPCION SECTION ────────────────────────────────
  const notaLabel = items.map(i => i.descripcion).join(', ').toUpperCase()

  const notaRow = new TableRow({
    height: { value: 420 },
    children: [
      new TableCell({
        width: { size: TABLE_W, type: WidthType.DXA },
        columnSpan: 4,
        borders: cellBorder,
        margins: { top: 80, bottom: 80, left: 160, right: 160 },
        children: [
          new Paragraph({
            children: [
              new TextRun({ text: 'POR ESTE MEDIO PRESENTAMOS COTIZACION DE ', ...bold, ...fontAptos, size: 20 }),
              new TextRun({ text: notaLabel, ...bold, ...fontAptos, size: 20 }),
            ]
          })
        ]
      })
    ]
  })

  const proyectoRow = new TableRow({
    height: { value: 420 },
    children: [
      new TableCell({
        width: { size: TABLE_W, type: WidthType.DXA },
        columnSpan: 4,
        borders: cellBorder,
        margins: { top: 80, bottom: 80, left: 160, right: 160 },
        children: [
          new Paragraph({
            children: [
              new TextRun({ text: 'PROYECTO : ', ...bold, ...fontAptos, size: 20 }),
              new TextRun({ text: `Residencial San Andrés      VIVIENDA. ${vivienda}`, size: 20, font: 'Abadi Extra Light' }),
            ]
          }),
          new Paragraph({
            children: [
              new TextRun({ text: `POLÍGONO. ${poligono}`, ...bold, ...fontAptos, size: 20 }),
            ]
          }),
        ]
      })
    ]
  })

  const totalFinalRow = new TableRow({
    height: { value: 420 },
    children: [
      new TableCell({
        width: { size: COL.desc + COL.cant + COL.uni, type: WidthType.DXA },
        columnSpan: 3,
        borders: cellBorder,
        margins: { top: 60, bottom: 60, left: 100, right: 100 },
        children: [new Paragraph({ children: [new TextRun('')] })]
      }),
      new TableCell({
        width: { size: COL.total, type: WidthType.DXA },
        borders: cellBorder,
        margins: { top: 60, bottom: 60, left: 100, right: 100 },
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ text: fmtCurrency(total), ...bold, ...fontTimes, size: 20 })]
          })
        ]
      }),
    ]
  })

  const totalGeneralRow2 = new TableRow({
    height: { value: 420 },
    children: [
      new TableCell({
        width: { size: COL.desc + COL.cant + COL.uni, type: WidthType.DXA },
        columnSpan: 3,
        borders: cellBorder,
        shading: { fill: 'D9D9D9', type: ShadingType.CLEAR },
        margins: { top: 60, bottom: 60, left: 120, right: 120 },
        children: [
          new Paragraph({
            children: [new TextRun({ text: 'TOTAL GENERAL', ...bold, ...fontTimes, size: 20 })]
          })
        ]
      }),
      makeCell(fmtCurrency(total), COL.total, { align: AlignmentType.CENTER, bold: true, shading: { fill: 'D9D9D9', type: ShadingType.CLEAR } }),
    ]
  })

  const ivaRow = new TableRow({
    height: { value: 380 },
    children: [
      new TableCell({
        width: { size: TABLE_W, type: WidthType.DXA },
        columnSpan: 4,
        borders: noBorder,
        margins: { top: 80, bottom: 80, left: 160, right: 160 },
        children: [
          new Paragraph({
            children: [new TextRun({ text: 'PRECIOS INCLUYEN IVA', size: 20, font: 'Calibri' })]
          })
        ]
      })
    ]
  })

  const secondTable = new Table({
    width: { size: TABLE_W, type: WidthType.DXA },
    columnWidths: [COL.desc, COL.cant, COL.uni, COL.total],
    rows: [notaRow, proyectoRow, totalFinalRow, totalGeneralRow2, ivaRow]
  })

  // ── DOCUMENT ─────────────────────────────────────────────────
  const doc = new Document({
    sections: [{
      properties: {
        page: {
          size: { width: 12240, height: 15840 },
          margin: { top: 720, right: 720, bottom: 720, left: 720 }
        }
      },
      children: [
        // Title
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 160 },
          children: [new TextRun({ text: 'COTIZACION', ...bold, ...fontAptos, size: 28 })]
        }),

        // Cliente + Fecha
        new Paragraph({
          spacing: { after: 80 },
          children: [
            new TextRun({ text: 'CLIENTE', ...bold, ...fontAptos, size: 20 }),
            new TextRun({ text: ' : ', ...bold, size: 20 }),
            new TextRun({ text: cliente, ...fontAbadi, size: 20 }),
            new TextRun({ text: '          ', size: 20 }),
            new TextRun({ text: 'FECHA', ...bold, ...fontAptos, size: 20 }),
            new TextRun({ text: ` :   ${fecha}`, ...bold, size: 20 }),
          ]
        }),

        // Dirección
        new Paragraph({
          spacing: { after: 80 },
          children: [
            new TextRun({ text: 'DIRECCION: ', ...bold, ...fontAptos, size: 20 }),
            new TextRun({ text: direccion, ...fontAbadi, ...bold, size: 20 }),
          ]
        }),

        new Paragraph({ spacing: { after: 160 }, children: [new TextRun('')] }),

        // Main table
        mainTable,

        new Paragraph({ spacing: { after: 200 }, children: [new TextRun('')] }),

        // Second table (nota + proyecto)
        secondTable,
      ]
    }]
  })

  const blob = await Packer.toBlob(doc)
  const filename = `COTIZACION_${vivienda || 'DTE'}_${fecha.replace(/\//g, '-')}.docx`
  saveAs(blob, filename)
  return filename
}
