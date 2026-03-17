'use client'

import { useState, useRef, useCallback } from 'react'
import Papa from 'papaparse'
import { ModelConfig, DEFAULT_CONFIG, EvalResult, EvalSummary, TIER_META, getTier } from '@/lib/types'
import { ModelPanel } from '@/components/ModelPanel'

// ── Tier Chip ─────────────────────────────────────────────────────────────────
function TierChip({ tier }: { tier: EvalResult['tier'] }) {
  const m = TIER_META[tier]
  return (
    <span style={{
      fontSize: 10, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase',
      padding: '3px 9px', borderRadius: 20,
      background: m.bg, color: m.color,
      border: `1px solid ${m.color}30`,
      whiteSpace: 'nowrap',
    }}>{m.label}</span>
  )
}

// ── Score Ring ────────────────────────────────────────────────────────────────
function ScoreRing({ score, size = 44 }: { score: number; size?: number }) {
  const tier = getTier(score)
  const color = TIER_META[tier].color
  const r = (size - 4) / 2
  const circ = 2 * Math.PI * r
  const dash = (score / 100) * circ
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ flexShrink: 0 }}>
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={`${color}20`} strokeWidth={3} />
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth={3}
        strokeDasharray={`${dash} ${circ - dash}`}
        strokeDashoffset={circ / 4}
        strokeLinecap="round"
        style={{ transition: 'stroke-dasharray 0.5s ease' }}
      />
      <text x={size/2} y={size/2 + 5} textAnchor="middle"
        style={{ fontFamily: 'var(--body)', fontSize: 13, fontWeight: 600, fill: color }}>
        {score}
      </text>
    </svg>
  )
}

// ── Result Card ───────────────────────────────────────────────────────────────
function ResultCard({ result }: { result: EvalResult }) {
  const [open, setOpen] = useState(false)
  const m = TIER_META[result.tier]
  return (
    <div className="card" style={{ borderLeft: `3px solid ${m.color}`, overflow: 'hidden' }}>
      <div onClick={() => setOpen(o => !o)} style={{
        display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px',
        cursor: 'pointer', userSelect: 'none',
      }}>
        <ScoreRing score={result.score} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 13, color: 'var(--ink)', marginBottom: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 500 }}>
            {result.target}
          </div>
          <div style={{ fontSize: 11, color: 'var(--ink3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {result.source}
          </div>
        </div>
        <TierChip tier={result.tier} />
        <span style={{ color: 'var(--ink4)', fontSize: 11, marginLeft: 4, transition: 'transform 0.2s', display: 'inline-block', transform: open ? 'rotate(180deg)' : 'none' }}>▼</span>
      </div>

      {open && (
        <div style={{ borderTop: '1px solid var(--border)', padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 12, background: 'var(--surface2)' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <span className="label">Source</span>
              <div style={{ fontSize: 13, color: 'var(--ink2)', lineHeight: 1.7, padding: '8px 10px', background: 'var(--surface)', borderRadius: 8, border: '1px solid var(--border)' }}>{result.source}</div>
            </div>
            <div>
              <span className="label">Translation</span>
              <div style={{ fontSize: 13, color: 'var(--ink)', lineHeight: 1.7, padding: '8px 10px', background: 'var(--surface)', borderRadius: 8, border: '1px solid var(--border)' }}>{result.target}</div>
            </div>
          </div>

          {result.issues.length > 0 && (
            <div>
              <span className="label">Issues Found</span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {result.issues.map((iss, i) => (
                  <div key={i} style={{ display: 'flex', gap: 8, fontSize: 12, color: 'var(--red)', alignItems: 'flex-start' }}>
                    <span style={{ color: 'var(--amber)', marginTop: 1 }}>·</span> {iss}
                  </div>
                ))}
              </div>
            </div>
          )}

          {result.suggestion && result.suggestion !== 'None' && (
            <div style={{ background: 'var(--accent-d)', border: '1px solid var(--accent)30', borderRadius: 8, padding: '10px 12px' }}>
              <span className="label" style={{ color: 'var(--accent)' }}>Suggestion</span>
              <div style={{ fontSize: 13, color: 'var(--ink)', lineHeight: 1.6 }}>{result.suggestion}</div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ── Summary Bar ───────────────────────────────────────────────────────────────
function SummaryBar({ summary }: { summary: EvalSummary }) {
  const pct = Math.round((summary.publishReady / summary.total) * 100)
  return (
    <div className="card" style={{ padding: '18px 22px', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', gap: 28, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        {[
          { val: summary.total,        label: 'Total',          color: 'var(--ink)' },
          { val: `${summary.avgScore}`, label: 'Avg Score',      color: 'var(--accent)' },
          { val: summary.publishReady,  label: 'Publish-Ready',  color: TIER_META['publish-ready'].color },
          { val: summary.flawed,        label: 'Flawed',         color: TIER_META['flawed'].color },
          { val: summary.unusable,      label: 'Unusable',       color: TIER_META['unusable'].color },
          { val: summary.error,         label: "Won't Process",  color: TIER_META['error'].color },
        ].map(s => (
          <div key={s.label} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span style={{ fontFamily: 'var(--display)', fontSize: 28, fontWeight: 500, color: s.color, lineHeight: 1 }}>{s.val}</span>
            <span style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--ink3)' }}>{s.label}</span>
          </div>
        ))}
        <div style={{ marginLeft: 'auto' }}>
          <button onClick={() => exportCSV(summary.results)} style={{
            padding: '8px 16px', borderRadius: 8, cursor: 'pointer', fontFamily: 'var(--body)',
            fontSize: 12, fontWeight: 500, border: '1px solid var(--border2)',
            background: 'var(--surface2)', color: 'var(--ink2)', transition: 'all 0.15s',
          }}>
            ↓ Export CSV
          </button>
        </div>
      </div>
      {/* Progress bar */}
      <div style={{ height: 5, background: 'var(--bg2)', borderRadius: 3, overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${pct}%`, background: TIER_META['publish-ready'].color, borderRadius: 3, transition: 'width 0.6s ease' }} />
      </div>
      <div style={{ fontSize: 11, color: 'var(--ink3)' }}>{pct}% of segments are publish-ready</div>
    </div>
  )
}

function exportCSV(results: EvalResult[]) {
  const rows = [['ID','Score','Tier','Source','Translation','Issues','Suggestion'],
    ...results.map(r => [r.id, r.score, TIER_META[r.tier].label, r.source, r.target, r.issues.join(' | '), r.suggestion])]
  const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g,'""')}"`).join(',')).join('\n')
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([csv],{type:'text/csv'})), download: 'translateeval-report.csv' })
  a.click()
}

// ── Main ──────────────────────────────────────────────────────────────────────
export default function Home() {
  const [config, setConfig]       = useState<ModelConfig>(DEFAULT_CONFIG)
  const [inputMode, setInputMode] = useState<'single'|'batch'>('single')
  const [source, setSource]       = useState('')
  const [target, setTarget]       = useState('')
  const [context, setContext]     = useState('')
  const [csvRows, setCsvRows]     = useState<{source:string;target:string}[]>([])
  const [csvName, setCsvName]     = useState('')
  const [loading, setLoading]     = useState(false)
  const [progress, setProgress]   = useState(0)
  const [summary, setSummary]     = useState<EvalSummary|null>(null)
  const [error, setError]         = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const handleCSV = useCallback((file: File) => {
    setCsvName(file.name)
    Papa.parse(file, {
      header: true, skipEmptyLines: true,
      complete: (r) => {
        const rows = (r.data as Record<string,string>[])
          .map(row => ({ source: row.source||row.Source||row.src||'', target: row.target||row.Target||row.tgt||row.translation||'' }))
          .filter(row => row.source && row.target)
        setCsvRows(rows)
      },
    })
  }, [])

  const run = async () => {
    setError(''); setSummary(null); setLoading(true); setProgress(0)
    const items = inputMode === 'single'
      ? [{ id:1, source, target }]
      : csvRows.map((r,i) => ({ id:i+1, ...r }))

    try {
      const CHUNK = 5; const all: EvalResult[] = []
      for (let i = 0; i < items.length; i += CHUNK) {
        const res = await fetch('/api/evaluate', {
          method: 'POST',
          headers: { 'Content-Type':'application/json' },
          body: JSON.stringify({ items: items.slice(i, i+CHUNK), context, modelConfig: config }),
        })
        const data = await res.json()
        if (data.error) throw new Error(data.error)
        all.push(...data.results)
        setProgress(Math.round((all.length / items.length) * 100))
      }
      const scores = all.map(r => r.score)
      setSummary({
        total: all.length,
        avgScore: Math.round(scores.reduce((a,b) => a+b, 0) / scores.length),
        publishReady: all.filter(r => r.tier==='publish-ready').length,
        flawed:       all.filter(r => r.tier==='flawed').length,
        unusable:     all.filter(r => r.tier==='unusable').length,
        error:        all.filter(r => r.tier==='error').length,
        results:      all,
      })
    } catch(e: unknown) {
      setError(e instanceof Error ? e.message : 'Unknown error')
    } finally { setLoading(false); setProgress(0) }
  }

  const canRun = !loading && (inputMode==='single' ? (source.trim() && target.trim()) : csvRows.length > 0)

  return (
    <div style={{ display:'grid', gridTemplateRows:'auto 1fr', minHeight:'100vh' }}>

      {/* Header */}
      <header style={{
        borderBottom: '1px solid var(--border)', padding: '0 28px',
        display:'flex', alignItems:'center', gap:16, height:56,
        position:'sticky', top:0, zIndex:100,
        background:'rgba(248,245,240,0.92)', backdropFilter:'blur(12px)',
      }}>
        <span style={{ fontFamily:'var(--display)', fontSize:22, fontWeight:500, letterSpacing:'-0.01em', color:'var(--ink)' }}>
          Translate<span style={{ color:'var(--amber)' }}>Eval</span>
        </span>
        <span style={{ fontSize:11, color:'var(--ink4)', fontWeight:500, letterSpacing:'0.08em', textTransform:'uppercase' }}>
          Translation Quality Assessment
        </span>
        <div style={{ marginLeft:'auto', display:'flex', gap:8, alignItems:'center' }}>
          <div style={{
            display:'flex', alignItems:'center', gap:6, fontSize:11,
            color: config.provider==='ollama' ? 'var(--green)' : 'var(--accent)',
            background: config.provider==='ollama' ? 'var(--green-d)' : 'var(--accent-d)',
            padding:'4px 10px', borderRadius:20, fontWeight:500,
          }}>
            <span style={{ width:6, height:6, borderRadius:'50%', background: config.provider==='ollama' ? 'var(--green)' : 'var(--accent)', display:'inline-block' }} />
            {config.provider === 'ollama' ? `Local · ${config.ollamaModel}` : config.provider === 'anthropic' ? `Anthropic · ${config.anthropicModel}` : `Cloud · ${config.openaiModel}`}
          </div>
        </div>
      </header>

      <div style={{ display:'grid', gridTemplateColumns:'320px 1fr', height:'calc(100vh - 56px)', overflow:'hidden' }}>

        {/* Sidebar */}
        <aside style={{
          borderRight:'1px solid var(--border)', background:'var(--bg2)',
          padding:'20px 16px', overflowY:'auto',
          display:'flex', flexDirection:'column', gap:16,
        }}>

          {/* Model */}
          <div className="card" style={{ padding:16 }}>
            <ModelPanel config={config} onChange={setConfig} />
          </div>

          {/* Input */}
          <div className="card" style={{ padding:16, display:'flex', flexDirection:'column', gap:12 }}>
            <span className="label">Input Mode</span>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:4 }}>
              {(['single','batch'] as const).map(m => (
                <button key={m} onClick={() => setInputMode(m)} style={{
                  padding:'8px', borderRadius:8, cursor:'pointer', fontFamily:'var(--body)',
                  fontSize:12, fontWeight:500, transition:'all 0.15s',
                  border: inputMode===m ? '1.5px solid var(--accent)' : '1px solid var(--border)',
                  background: inputMode===m ? 'var(--accent-d)' : 'var(--surface)',
                  color: inputMode===m ? 'var(--accent)' : 'var(--ink2)',
                }}>
                  {m==='single' ? '✏️ Single' : '📋 Batch CSV'}
                </button>
              ))}
            </div>

            {inputMode === 'single' ? (
              <>
                <div>
                  <span className="label">Source Text</span>
                  <textarea rows={4} value={source} onChange={e=>setSource(e.target.value)} placeholder="Original text…" />
                </div>
                <div>
                  <span className="label">Translation</span>
                  <textarea rows={4} value={target} onChange={e=>setTarget(e.target.value)} placeholder="Translated text…" />
                </div>
              </>
            ) : (
              <div>
                <span className="label">CSV File <span style={{color:'var(--ink4)',textTransform:'none',fontWeight:400}}>— columns: source, target</span></span>
                <div
                  onClick={() => fileRef.current?.click()}
                  onDrop={e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if(f?.name.endsWith('.csv')) handleCSV(f) }}
                  onDragOver={e => e.preventDefault()}
                  style={{
                    border:'1.5px dashed var(--border2)', borderRadius:10, padding:'20px 14px',
                    textAlign:'center', cursor:'pointer', background:'var(--surface)',
                    transition:'all 0.15s',
                  }}
                >
                  {csvRows.length > 0 ? (
                    <>
                      <div style={{fontSize:12,color:'var(--accent)',fontWeight:500,marginBottom:2}}>{csvName}</div>
                      <div style={{fontSize:11,color:'var(--ink3)'}}>{csvRows.length} segments loaded</div>
                    </>
                  ) : (
                    <>
                      <div style={{fontSize:12,color:'var(--ink2)',marginBottom:3}}>Drop CSV or click to browse</div>
                    </>
                  )}
                </div>
                <input ref={fileRef} type="file" accept=".csv" style={{display:'none'}} onChange={e => e.target.files?.[0] && handleCSV(e.target.files[0])} />
              </div>
            )}

            <div>
              <span className="label">Context / Style Guide <span style={{color:'var(--ink4)',textTransform:'none',fontWeight:400}}>(optional)</span></span>
              <textarea rows={3} value={context} onChange={e=>setContext(e.target.value)} placeholder="e.g. Game RPG, formal register, avoid contractions…" />
            </div>
          </div>

          {/* Run */}
          <button onClick={run} disabled={!canRun} style={{
            padding:'12px', borderRadius:10, border:'none', cursor: canRun ? 'pointer' : 'not-allowed',
            fontFamily:'var(--body)', fontSize:14, fontWeight:600, transition:'all 0.15s',
            background: canRun ? 'var(--accent)' : 'var(--border2)',
            color: canRun ? '#fff' : 'var(--ink4)',
            boxShadow: canRun ? '0 2px 8px rgba(91,159,212,0.3)' : 'none',
          }}>
            {loading ? `Evaluating… ${progress}%` : '▶  Run Evaluation'}
          </button>

          {loading && (
            <div style={{ height:4, background:'var(--border)', borderRadius:2, overflow:'hidden' }}>
              <div style={{ height:'100%', width:`${progress}%`, background:'var(--accent)', transition:'width 0.4s ease', borderRadius:2 }} />
            </div>
          )}
        </aside>

        {/* Results */}
        <main style={{ overflowY:'auto', padding:24, display:'flex', flexDirection:'column', gap:14 }}>
          {error && (
            <div style={{ background:'var(--red-d)', border:`1px solid ${TIER_META.error.color}40`, borderRadius:'var(--r2)', padding:'12px 16px', fontSize:13, color:'var(--red)' }}>
              ✗ {error}
            </div>
          )}

          {summary ? (
            <>
              <SummaryBar summary={summary} />
              {summary.results.map(r => <ResultCard key={r.id} result={r} />)}
            </>
          ) : (
            <div style={{ flex:1, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:16, opacity:0.35 }}>
              <div style={{ fontFamily:'var(--display)', fontSize:64, lineHeight:1 }}>⚖</div>
              <div style={{ fontSize:13, color:'var(--ink2)', textAlign:'center', lineHeight:2 }}>
                Configure model and input on the left<br />then hit Run Evaluation
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
