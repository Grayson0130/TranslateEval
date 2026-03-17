import { NextRequest, NextResponse } from 'next/server'
import { ModelConfig, EvalResult, buildEvalPrompt, getTier } from '@/lib/types'
import { callLLM, safeParseJSON } from '@/lib/llm'

export const runtime = 'nodejs'
export const maxDuration = 120

interface EvalRequest {
  items: { id: number; source: string; target: string }[]
  context?: string
  modelConfig: ModelConfig
}

export async function POST(req: NextRequest) {
  const { items, context, modelConfig }: EvalRequest = await req.json()
  if (!items?.length) return NextResponse.json({ error: 'No items provided' }, { status: 400 })

  const results: EvalResult[] = []

  for (const item of items) {
    try {
      const prompt = buildEvalPrompt(item.source, item.target, context)
      const raw = await callLLM(modelConfig, prompt)
      const parsed = safeParseJSON<{ score: number; issues: string[]; suggestion: string }>(raw)

      if (!parsed) throw new Error('Invalid JSON response')

      const score = Math.min(100, Math.max(0, Number(parsed.score) || 0))
      results.push({
        id: item.id,
        source: item.source,
        target: item.target,
        score,
        tier: getTier(score),
        issues: Array.isArray(parsed.issues) ? parsed.issues : [],
        suggestion: parsed.suggestion || 'None',
      })
    } catch {
      results.push({
        id: item.id, source: item.source, target: item.target,
        score: 0, tier: 'error',
        issues: ['Model call failed or returned invalid response'],
        suggestion: 'N/A',
      })
    }
  }

  return NextResponse.json({ results })
}
