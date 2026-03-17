// ── API Provider Types ────────────────────────────────────────────────────────

export type ProviderType = 'ollama' | 'openai' | 'dashscope' | 'anthropic'

export interface ModelConfig {
  provider: ProviderType
  // Ollama
  ollamaHost: string
  ollamaModel: string
  // OpenAI-compatible (OpenAI, DashScope, Groq, etc.)
  openaiBaseUrl: string
  openaiApiKey: string
  openaiModel: string
  // Anthropic
  anthropicApiKey: string
  anthropicModel: string
}

export const DEFAULT_CONFIG: ModelConfig = {
  provider: 'ollama',
  ollamaHost: 'http://localhost:11434',
  ollamaModel: 'qwen2.5:14b',
  openaiBaseUrl: 'https://api.openai.com/v1',
  openaiApiKey: '',
  openaiModel: 'gpt-4o-mini',
  anthropicApiKey: '',
  anthropicModel: 'claude-3-5-haiku-20241022',
}

export const PROVIDER_PRESETS: Record<string, { label: string; baseUrl: string; placeholder: string }> = {
  openai:     { label: 'OpenAI',     baseUrl: 'https://api.openai.com/v1',                              placeholder: 'gpt-4o-mini' },
  dashscope:  { label: 'DashScope',  baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',      placeholder: 'qwen-plus' },
  groq:       { label: 'Groq',       baseUrl: 'https://api.groq.com/openai/v1',                         placeholder: 'llama-3.1-8b-instant' },
  deepseek:   { label: 'DeepSeek',   baseUrl: 'https://api.deepseek.com/v1',                            placeholder: 'deepseek-chat' },
  siliconflow:{ label: 'SiliconFlow',baseUrl: 'https://api.siliconflow.cn/v1',                          placeholder: 'Qwen/Qwen2.5-7B-Instruct' },
}

// ── Eval Result Types ─────────────────────────────────────────────────────────

export type ScoreTier = 'publish-ready' | 'flawed' | 'unusable' | 'error'

export interface EvalResult {
  id: number
  source: string
  target: string
  score: number
  tier: ScoreTier
  issues: string[]
  suggestion: string
}

export interface EvalSummary {
  total: number
  avgScore: number
  publishReady: number
  flawed: number
  unusable: number
  error: number
  results: EvalResult[]
}

export function getTier(score: number): ScoreTier {
  if (score >= 91) return 'publish-ready'
  if (score >= 70) return 'flawed'
  if (score >= 50) return 'unusable'
  return 'error'
}

export const TIER_META: Record<ScoreTier, { label: string; color: string; bg: string }> = {
  'publish-ready': { label: 'Publish-Ready', color: '#4a9960', bg: '#f0f7f2' },
  'flawed':        { label: 'Flawed',        color: '#b45309', bg: '#fef7ec' },
  'unusable':      { label: 'Unusable',      color: '#c0392b', bg: '#fdf2f1' },
  'error':         { label: "Won't Process", color: '#6b7280', bg: '#f3f4f6' },
}

// ── Prompt Builder ────────────────────────────────────────────────────────────

export function buildEvalPrompt(source: string, target: string, context?: string): string {
  return `You are a professional translation quality evaluator specializing in game localization and technical content.

${context ? `Style Guide / Context:\n${context}\n\n` : ''}Source text:
${source}

Translation to evaluate:
${target}

Score from 0–100 across: Accuracy, Fluency, Terminology, Style.

Respond ONLY in valid JSON, no markdown, no extra text:
{
  "score": <integer 0-100>,
  "issues": ["<concise issue>", ...],
  "suggestion": "<one improvement sentence, or 'None' if perfect>"
}`
}
