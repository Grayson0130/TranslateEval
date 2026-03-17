import OpenAI from 'openai'
import Anthropic from '@anthropic-ai/sdk'
import { ModelConfig } from './types'

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system'
  content: string | { type: 'text'; text: string }[] | ({ type: 'text'; text: string } | { type: 'image'; source: { type: 'base64'; media_type: string; data: string } })[]
}

// Unified text completion across all providers
export async function callLLM(config: ModelConfig, prompt: string): Promise<string> {
  if (config.provider === 'anthropic') {
    const client = new Anthropic({ apiKey: config.anthropicApiKey })
    const res = await client.messages.create({
      model: config.anthropicModel,
      max_tokens: 1024,
      messages: [{ role: 'user', content: prompt }],
    })
    return res.content[0].type === 'text' ? res.content[0].text : ''
  }

  // OpenAI-compatible (ollama, openai, dashscope, groq, etc.)
  const baseURL = config.provider === 'ollama'
    ? `${config.ollamaHost}/v1`
    : config.openaiBaseUrl

  const apiKey = config.provider === 'ollama' ? 'ollama' : config.openaiApiKey
  const model = config.provider === 'ollama' ? config.ollamaModel : config.openaiModel

  const client = new OpenAI({ baseURL, apiKey })
  const res = await client.chat.completions.create({
    model,
    messages: [{ role: 'user', content: prompt }],
    temperature: 0.1,
  })
  return res.choices[0]?.message?.content ?? ''
}

// Safe JSON parse stripping markdown fences
export function safeParseJSON<T>(raw: string): T | null {
  try {
    const cleaned = raw.replace(/```json\s*/g, '').replace(/```\s*/g, '').trim()
    return JSON.parse(cleaned) as T
  } catch {
    return null
  }
}
