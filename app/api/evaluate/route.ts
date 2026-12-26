// app/api/evaluate/route.ts
// 服务端代理 — API Key 只存在服务器，永远不暴露给浏览器

import { NextRequest, NextResponse } from 'next/server';

const DIFY_API_BASE = process.env.DIFY_API_BASE!;   // 服务端专用，无 NEXT_PUBLIC_ 前缀
const DIFY_API_KEY  = process.env.DIFY_API_KEY!;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { source_text, target_text, source_lang, target_lang, guidelines } = body;

    // 基本校验
    if (!source_text || !target_text || !source_lang || !target_lang) {
      return NextResponse.json(
        { error: 'Missing required fields: source_text, target_text, source_lang, target_lang' },
        { status: 400 }
      );
    }

    // 转发给 Dify
    const difyRes = await fetch(`${DIFY_API_BASE}/workflows/run`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${DIFY_API_KEY}`,
      },
      body: JSON.stringify({
        inputs: { source_text, target_text, source_lang, target_lang, guidelines: guidelines || '' },
        response_mode: 'blocking',
        user: 'frontend-user',
      }),
    });

    if (!difyRes.ok) {
      const errText = await difyRes.text();
      console.error('[Dify] API error:', difyRes.status, errText);
      return NextResponse.json(
        { error: `Dify API error ${difyRes.status}` },
        { status: difyRes.status }
      );
    }

    const data = await difyRes.json();

    if (data.data?.status === 'failed') {
      return NextResponse.json(
        { error: `Workflow failed: ${data.data?.error || 'Unknown error'}` },
        { status: 500 }
      );
    }

    const outputs = data.data?.outputs;
    if (!outputs?.result) {
      return NextResponse.json({ error: 'No result from workflow' }, { status: 500 });
    }

    // 解析 Code 节点返回的 JSON 字符串
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(outputs.result);
    } catch {
      return NextResponse.json(
        { error: `Failed to parse workflow result: ${outputs.result}` },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true, result: parsed });

  } catch (err) {
    console.error('[evaluate] Unexpected error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
