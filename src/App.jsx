import { useState, useRef, useCallback } from 'react'
import { generateCotizacion } from './generateDocx'

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────
function fmtDate(d) {
  if (!d) return ''
  const [y, m, day] = d.split('-')
  return `${day}/${m}/${y}`
}

function fmtCur(v) {
  return `$${Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}`
}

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

// ─────────────────────────────────────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────────────────────────────────────
function Tag({ children, color = '#f0c040' }) {
  return (
    <span style={{
      display: 'inline-block',
      background: color + '22',
      color,
      border: `1px solid ${color}55`,
      borderRadius: 4,
      padding: '1px 8px',
      fontSize: 11,
      fontFamily: "'DM Mono', monospace",
      letterSpacing: '0.04em',
    }}>
      {children}
    </span>
  )
}

function Field({ label, value }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ fontSize: 10, color: 'var(--muted)', fontFamily: "'DM Mono', monospace", letterSpacing: '0.08em', marginBottom: 2, textTransform: 'uppercase' }}>
        {label}
      </div>
      <div style={{ fontSize: 14, color: 'var(--text)', fontWeight: 500, wordBreak: 'break-word' }}>
        {value || <span style={{ color: 'var(--muted)', fontStyle: 'italic' }}>—</span>}
      </div>
    </div>
  )
}

function DropZone({ onFile }) {
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef()

  const handleDrop = useCallback((e) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) onFile(file)
  }, [onFile])

  const handleChange = (e) => {
    const file = e.target.files[0]
    if (file) onFile(file)
  }

  return (
    <div
      onClick={() => inputRef.current.click()}
      onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      style={{
        border: `2px dashed ${dragging ? 'var(--accent)' : 'var(--border)'}`,
        borderRadius: 12,
        padding: '52px 32px',
        textAlign: 'center',
        cursor: 'pointer',
        background: dragging ? '#f0c04008' : 'var(--surface)',
        transition: 'all 0.2s ease',
      }}
    >
      <div style={{ fontSize: 40, marginBottom: 16 }}>📄</div>
      <div style={{ fontSize: 17, fontWeight: 700, marginBottom: 8, color: 'var(--text)' }}>
        Arrastra tu archivo JSON aquí
      </div>
      <div style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 20 }}>
        o haz clic para seleccionar desde tu computadora
      </div>
      <Tag>Archivo JSON del DTE — Ministerio de Hacienda</Tag>
      <input ref={inputRef} type="file" accept=".json" onChange={handleChange} style={{ display: 'none' }} />
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Main App
// ─────────────────────────────────────────────────────────────────────────────
export default function App() {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(null)

  const handleFile = (file) => {
    setError(null)
    setSuccess(null)
    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const json = JSON.parse(e.target.result)
        // Validate it looks like a DTE
        if (!json.identificacion || !json.receptor || !json.cuerpoDocumento) {
          throw new Error('El archivo no parece ser un DTE válido del Ministerio de Hacienda.')
        }
        setData(json)
      } catch (err) {
        setError(err.message || 'Error al leer el archivo JSON.')
        setData(null)
      }
    }
    reader.readAsText(file)
  }

  const handleGenerate = async () => {
    if (!data) return
    setLoading(true)
    setSuccess(null)
    try {
      const filename = await generateCotizacion(data)
      setSuccess(filename)
    } catch (err) {
      setError('Error generando el documento: ' + err.message)
    }
    setLoading(false)
  }

  const handleReset = () => {
    setData(null)
    setError(null)
    setSuccess(null)
  }

  // ── derived display values ────────────────────────────────────
  const obs = data?.extension?.observaciones || ''
  const polyMatch = obs.match(/poligono\s+([A-Z0-9]+)/i)
  const casaMatch = obs.match(/casa\s+([A-Z0-9]+)/i)

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>

      {/* ── NAV ───────────────────────────────────────────── */}
      <header style={{
        padding: '18px 32px',
        borderBottom: '1px solid var(--border)',
        display: 'flex',
        alignItems: 'center',
        gap: 16,
        background: 'var(--bg)',
        position: 'sticky',
        top: 0,
        zIndex: 10,
      }}>
        <div style={{
          width: 32, height: 32, borderRadius: 8,
          background: 'var(--accent)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 16, fontWeight: 900, color: '#0f0f0f',
        }}>D</div>
        <div>
          <div style={{ fontWeight: 800, fontSize: 15, letterSpacing: '-0.02em' }}>DTE Converter</div>
          <div style={{ fontSize: 11, color: 'var(--muted)', fontFamily: "'DM Mono', monospace" }}>JSON → Cotización Word</div>
        </div>
        <div style={{ marginLeft: 'auto' }}>
          <Tag color="#4caf82">El Salvador · MH</Tag>
        </div>
      </header>

      {/* ── MAIN ──────────────────────────────────────────── */}
      <main style={{ flex: 1, maxWidth: 780, margin: '0 auto', width: '100%', padding: '48px 24px' }}>

        {!data ? (
          /* ── UPLOAD STATE ── */
          <div className="fade-up fade-up-1">
            <div style={{ marginBottom: 40 }}>
              <h1 style={{
                fontSize: 36,
                fontWeight: 800,
                letterSpacing: '-0.04em',
                lineHeight: 1.1,
                marginBottom: 12,
              }}>
                De factura DTE<br />
                <span style={{ color: 'var(--accent)' }}>a cotización Word</span><br />
                en segundos.
              </h1>
              <p style={{ color: 'var(--muted)', fontSize: 15, maxWidth: 480 }}>
                Sube el JSON generado por el sistema del Ministerio de Hacienda y
                descarga automáticamente tu cotización en formato Word con tu plantilla.
              </p>
            </div>

            <DropZone onFile={handleFile} />

            {error && (
              <div style={{
                marginTop: 16,
                padding: '12px 16px',
                background: '#e05c5c18',
                border: '1px solid #e05c5c44',
                borderRadius: 8,
                color: '#e05c5c',
                fontSize: 13,
              }}>
                ⚠️ {error}
              </div>
            )}

            <div style={{
              marginTop: 48,
              padding: '24px',
              background: 'var(--surface)',
              borderRadius: 12,
              border: '1px solid var(--border)',
            }}>
              <div style={{ fontSize: 11, color: 'var(--muted)', fontFamily: "'DM Mono', monospace", marginBottom: 12, letterSpacing: '0.06em' }}>
                CÓMO FUNCIONA
              </div>
              {[
                ['01', 'Sube el JSON del DTE', 'El archivo que genera el sistema del Ministerio de Hacienda al crear tu factura electrónica.'],
                ['02', 'Revisamos los datos', 'Verifica cliente, fecha, dirección y los ítems de trabajo antes de generar.'],
                ['03', 'Descarga tu cotización', 'Word listo con tu formato: tabla de ítems, totales y nota de proyecto.'],
              ].map(([n, t, d]) => (
                <div key={n} style={{ display: 'flex', gap: 16, marginBottom: 16 }}>
                  <div style={{
                    width: 32, height: 32, minWidth: 32,
                    border: '1px solid var(--border)',
                    borderRadius: 6,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontFamily: "'DM Mono', monospace",
                    fontSize: 11,
                    color: 'var(--accent)',
                  }}>{n}</div>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 2 }}>{t}</div>
                    <div style={{ fontSize: 12, color: 'var(--muted)' }}>{d}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

        ) : (
          /* ── PREVIEW STATE ── */
          <div>
            {/* header bar */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 32 }}>
              <div>
                <div style={{ fontSize: 11, color: 'var(--muted)', fontFamily: "'DM Mono', monospace", marginBottom: 4, letterSpacing: '0.06em' }}>
                  DATOS DEL DTE
                </div>
                <h2 style={{ fontSize: 22, fontWeight: 800, letterSpacing: '-0.02em' }}>
                  Revisa antes de generar
                </h2>
              </div>
              <button
                onClick={handleReset}
                style={{
                  background: 'none',
                  border: '1px solid var(--border)',
                  color: 'var(--muted)',
                  borderRadius: 8,
                  padding: '8px 16px',
                  cursor: 'pointer',
                  fontSize: 13,
                  fontFamily: 'inherit',
                }}
              >
                ← Subir otro
              </button>
            </div>

            {/* info cards */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 24 }}>
              {/* Emisor */}
              <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, padding: 20 }} className="fade-up fade-up-1">
                <div style={{ fontSize: 10, color: 'var(--accent)', fontFamily: "'DM Mono', monospace", letterSpacing: '0.08em', marginBottom: 14 }}>EMISOR</div>
                <Field label="Nombre" value={data.emisor.nombre} />
                <Field label="NIT" value={data.emisor.nit} />
                <Field label="NRC" value={data.emisor.nrc} />
                <Field label="Actividad" value={data.emisor.descActividad} />
              </div>

              {/* Receptor */}
              <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, padding: 20 }} className="fade-up fade-up-2">
                <div style={{ fontSize: 10, color: 'var(--accent)', fontFamily: "'DM Mono', monospace", letterSpacing: '0.08em', marginBottom: 14 }}>RECEPTOR (CLIENTE)</div>
                <Field label="Nombre" value={data.receptor.nombre?.trim()} />
                <Field label="NIT" value={data.receptor.numDocumento} />
                <Field label="Dirección" value={data.receptor.direccion?.complemento?.replace(/\n/g, ' ')} />
                <Field label="Teléfono" value={data.receptor.telefono} />
              </div>
            </div>

            {/* DTE meta */}
            <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, padding: 20, marginBottom: 24 }} className="fade-up fade-up-3">
              <div style={{ fontSize: 10, color: 'var(--accent)', fontFamily: "'DM Mono', monospace", letterSpacing: '0.08em', marginBottom: 14 }}>DATOS DEL DOCUMENTO</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
                <Field label="Fecha" value={fmtDate(data.identificacion.fecEmi)} />
                <Field label="N° Control" value={data.identificacion.numeroControl} />
                <Field label="Código generación" value={data.identificacion.codigoGeneracion?.slice(0, 18) + '…'} />
                <Field label="Proyecto" value={obs} />
                <Field label="Polígono" value={polyMatch?.[1]} />
                <Field label="Vivienda" value={casaMatch?.[1]} />
              </div>
            </div>

            {/* Items table */}
            <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, padding: 20, marginBottom: 24 }} className="fade-up fade-up-4">
              <div style={{ fontSize: 10, color: 'var(--accent)', fontFamily: "'DM Mono', monospace", letterSpacing: '0.08em', marginBottom: 14 }}>
                ÍTEMS ({data.cuerpoDocumento.length})
              </div>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    {['#', 'Descripción', 'Cant.', 'Unidad', 'Precio Unit.', 'Total'].map(h => (
                      <th key={h} style={{ padding: '6px 8px', textAlign: h === 'Descripción' ? 'left' : 'right', color: 'var(--muted)', fontWeight: 500, fontSize: 11, fontFamily: "'DM Mono', monospace' " }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.cuerpoDocumento.map((item, i) => (
                    <tr key={i} style={{ borderBottom: '1px solid var(--border)' }}>
                      <td style={{ padding: '10px 8px', color: 'var(--muted)', fontFamily: "'DM Mono', monospace", fontSize: 11 }}>{item.numItem}</td>
                      <td style={{ padding: '10px 8px', fontWeight: 500 }}>{item.descripcion}</td>
                      <td style={{ padding: '10px 8px', textAlign: 'right', fontFamily: "'DM Mono', monospace" }}>{item.cantidad}</td>
                      <td style={{ padding: '10px 8px', textAlign: 'right', color: 'var(--muted)', fontFamily: "'DM Mono', monospace", fontSize: 11 }}>{UNIT_MAP[item.uniMedida] || item.uniMedida}</td>
                      <td style={{ padding: '10px 8px', textAlign: 'right', fontFamily: "'DM Mono', monospace" }}>{fmtCur(item.precioUni)}</td>
                      <td style={{ padding: '10px 8px', textAlign: 'right', fontFamily: "'DM Mono', monospace", fontWeight: 600, color: 'var(--accent)' }}>{fmtCur(item.ventaGravada)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={5} style={{ padding: '12px 8px', textAlign: 'right', fontWeight: 700, fontSize: 13 }}>TOTAL A PAGAR</td>
                    <td style={{ padding: '12px 8px', textAlign: 'right', fontWeight: 800, fontSize: 16, color: 'var(--accent)', fontFamily: "'DM Mono', monospace" }}>
                      {fmtCur(data.resumen.totalPagar)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Error */}
            {error && (
              <div style={{
                marginBottom: 16,
                padding: '12px 16px',
                background: '#e05c5c18',
                border: '1px solid #e05c5c44',
                borderRadius: 8,
                color: '#e05c5c',
                fontSize: 13,
              }}>
                ⚠️ {error}
              </div>
            )}

            {/* Success */}
            {success && (
              <div style={{
                marginBottom: 16,
                padding: '12px 16px',
                background: '#4caf8218',
                border: '1px solid #4caf8244',
                borderRadius: 8,
                color: 'var(--green)',
                fontSize: 13,
                fontFamily: "'DM Mono', monospace",
              }}>
                ✓ Descargado: {success}
              </div>
            )}

            {/* Generate button */}
            <button
              onClick={handleGenerate}
              disabled={loading}
              style={{
                width: '100%',
                padding: '18px 24px',
                background: loading ? 'var(--surface2)' : 'var(--accent)',
                color: loading ? 'var(--muted)' : '#0f0f0f',
                border: 'none',
                borderRadius: 12,
                fontSize: 16,
                fontWeight: 800,
                fontFamily: 'inherit',
                cursor: loading ? 'not-allowed' : 'pointer',
                letterSpacing: '-0.01em',
                transition: 'all 0.2s ease',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 10,
              }}
            >
              {loading ? (
                <>
                  <span style={{
                    display: 'inline-block',
                    width: 16, height: 16,
                    border: '2px solid var(--muted)',
                    borderTopColor: 'transparent',
                    borderRadius: '50%',
                    animation: 'spin 0.7s linear infinite',
                  }} />
                  Generando cotización…
                </>
              ) : (
                '↓ Generar y Descargar Cotización Word'
              )}
            </button>

            <p style={{ textAlign: 'center', fontSize: 11, color: 'var(--muted)', marginTop: 12 }}>
              El archivo se genera y descarga directamente en tu navegador. Ningún dato se envía a ningún servidor.
            </p>
          </div>
        )}
      </main>

      {/* ── FOOTER ──────────────────────────────────────────── */}
      <footer style={{
        padding: '20px 32px',
        borderTop: '1px solid var(--border)',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        fontSize: 11,
        color: 'var(--muted)',
        fontFamily: "'DM Mono', monospace",
      }}>
        <span>DTE Converter · 100% local · sin servidor</span>
        <span>Factura electrónica El Salvador</span>
      </footer>
    </div>
  )
}
