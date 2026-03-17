'use client'
import { ModelConfig, ProviderType, PROVIDER_PRESETS } from '@/lib/types'

const PROVIDERS: { id: ProviderType; label: string; icon: string }[] = [
  { id: 'ollama',    label: 'Local',     icon: '⚡' },
  { id: 'openai',    label: 'OpenAI fmt',icon: '☁️' },
  { id: 'anthropic', label: 'Anthropic', icon: '🔷' },
]

export function ModelPanel({ config, onChange }: {
  config: ModelConfig
  onChange: (c: ModelConfig) => void
}) {
  const set = (k: keyof ModelConfig, v: string) => onChange({ ...config, [k]: v })

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <span className="label">Model Provider</span>

      {/* Provider tabs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 4 }}>
        {PROVIDERS.map(p => (
          <button
            key={p.id}
            onClick={() => onChange({ ...config, provider: p.id })}
            style={{
              padding: '7px 4px', borderRadius: 8, cursor: 'pointer',
              fontFamily: 'var(--body)', fontSize: 11, fontWeight: 500,
              transition: 'all 0.15s', textAlign: 'center',
              border: config.provider === p.id ? '1.5px solid var(--accent)' : '1px solid var(--border)',
              background: config.provider === p.id ? 'var(--accent-d)' : 'var(--surface2)',
              color: config.provider === p.id ? 'var(--accent)' : 'var(--ink2)',
            }}
          >
            <div style={{ fontSize: 14, marginBottom: 2 }}>{p.icon}</div>
            {p.label}
          </button>
        ))}
      </div>

      {/* Ollama */}
      {config.provider === 'ollama' && (
        <>
          <div>
            <span className="label">Ollama Host</span>
            <input value={config.ollamaHost} onChange={e => set('ollamaHost', e.target.value)} placeholder="http://localhost:11434" />
          </div>
          <div>
            <span className="label">Model</span>
            <input value={config.ollamaModel} onChange={e => set('ollamaModel', e.target.value)} placeholder="qwen2.5:14b" />
          </div>
        </>
      )}

      {/* OpenAI-compatible */}
      {config.provider === 'openai' && (
        <>
          <div>
            <span className="label">Preset</span>
            <select
              defaultValue=""
              onChange={e => {
                const p = PROVIDER_PRESETS[e.target.value]
                if (p) onChange({ ...config, openaiBaseUrl: p.baseUrl, openaiModel: p.placeholder })
              }}
            >
              <option value="">— select preset —</option>
              {Object.entries(PROVIDER_PRESETS).map(([k, v]) => (
                <option key={k} value={k}>{v.label}</option>
              ))}
            </select>
          </div>
          <div>
            <span className="label">Base URL</span>
            <input value={config.openaiBaseUrl} onChange={e => set('openaiBaseUrl', e.target.value)} placeholder="https://api.openai.com/v1" />
          </div>
          <div>
            <span className="label">API Key</span>
            <input type="password" value={config.openaiApiKey} onChange={e => set('openaiApiKey', e.target.value)} placeholder="sk-..." />
          </div>
          <div>
            <span className="label">Model</span>
            <input value={config.openaiModel} onChange={e => set('openaiModel', e.target.value)} placeholder="gpt-4o-mini" />
          </div>
        </>
      )}

      {/* Anthropic */}
      {config.provider === 'anthropic' && (
        <>
          <div>
            <span className="label">API Key</span>
            <input type="password" value={config.anthropicApiKey} onChange={e => set('anthropicApiKey', e.target.value)} placeholder="sk-ant-..." />
          </div>
          <div>
            <span className="label">Model</span>
            <select value={config.anthropicModel} onChange={e => set('anthropicModel', e.target.value)}>
              <option value="claude-3-5-haiku-20241022">claude-3-5-haiku</option>
              <option value="claude-3-5-sonnet-20241022">claude-3-5-sonnet</option>
              <option value="claude-opus-4-5">claude-opus-4-5</option>
            </select>
          </div>
        </>
      )}
    </div>
  )
}
