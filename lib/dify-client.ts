// lib/dify-client.ts
// Dify Workflow API 集成 — 翻译质量评估系统

export interface EvaluationInput {
  source_text: string;
  target_text: string;
  source_lang: string;
  target_lang: string;
  guidelines?: string;
}

export interface EvaluationError {
  category: 'ACCURACY' | 'FLUENCY' | 'LOCALE_CONVENTIONS' | 'TERMINOLOGY' | 'STYLISTIC_APPROPRIATENESS' | 'FORMATTING_COMPLIANCE';
  severity: 'CRITICAL' | 'MAJOR' | 'MINOR' | 'PREFERENTIAL';
  description: string;
  source_fragment: string;
  target_fragment: string;
  suggested_fix: string;
}

export interface EvaluationResult {
  score: number;
  verdict: 'Publish-Ready' | 'Flawed' | 'Unusable' | 'Error';
  comments: string;
  corrected_text: string;
  errors: EvaluationError[];
  error_count: number;
  critical_count: number;
  major_count: number;
  minor_count: number;
  dimension_scores: {
    accuracy: number;
    fluency: number;
    style: number;
    formatting: number;
  };
  parse_success: boolean;
}

export interface SegmentResult extends EvaluationInput {
  id: string;
  status: 'pending' | 'processing' | 'completed' | 'error';
  result?: EvaluationResult;
  error?: string;
}

/**
 * 调用本地 Next.js API Route（/api/evaluate）。
 * API Route 在服务端持有 Dify API Key，浏览器永远不会接触到 Key。
 *
 * 数据流：
 *   Browser → POST /api/evaluate → Node.js → Dify (192.168.66.25/v1) → Node.js → Browser
 */
export async function runEvaluation(input: EvaluationInput): Promise<EvaluationResult> {
  const response = await fetch('/api/evaluate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || `API error ${response.status}`);
  }

  const data = await response.json();

  if (!data.ok || !data.result) {
    throw new Error(data.error || 'Empty result from API');
  }

  const r = data.result;

  return {
    score:           r.score           ?? 0,
    verdict:         r.verdict         ?? 'Error',
    comments:        r.comments        ?? 'No evaluation available.',
    corrected_text:  r.corrected_text  ?? '',
    errors:          r.errors          ?? [],
    error_count:     r.error_count     ?? 0,
    critical_count:  r.critical_count  ?? 0,
    major_count:     r.major_count     ?? 0,
    minor_count:     r.minor_count     ?? 0,
    dimension_scores: r.dimension_scores ?? { accuracy: 0, fluency: 0, style: 0, formatting: 0 },
    parse_success:   r.parse_success   ?? false,
  };
}

// ─────────────────────────────────────────────
// CSV 解析工具
// ─────────────────────────────────────────────

export interface CSVRow {
  source_text: string;
  target_text: string;
}

/**
 * 解析 CSV 文件内容。
 * 支持的格式（前两列）：
 *   source, target
 *   原文, 译文
 * 
 * 使用浏览器原生 FileReader + 简单手写 parser（避免引入 papaparse 依赖）
 */
export function parseCSV(content: string): CSVRow[] {
  const lines = content.split(/\r?\n/).filter(line => line.trim());
  if (lines.length < 2) return [];

  // 简单 CSV 解析（处理带引号的字段）
  const parseRow = (line: string): string[] => {
    const fields: string[] = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === ',' && !inQuotes) {
        fields.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    fields.push(current.trim());
    return fields;
  };

  // 跳过 header 行
  const rows = lines.slice(1);
  return rows
    .map(line => {
      const fields = parseRow(line);
      return {
        source_text: fields[0] || '',
        target_text: fields[1] || '',
      };
    })
    .filter(row => row.source_text && row.target_text);
}

/**
 * 读取 File 对象内容为字符串
 */
export function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target?.result as string);
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsText(file, 'UTF-8');
  });
}

// ─────────────────────────────────────────────
// 批量评估引擎 — 支持并发、进度回调、取消
// ─────────────────────────────────────────────

export interface BatchEvaluationOptions {
  concurrency?: number;           // 同时进行的请求数（默认 3）
  onProgress?: (completed: number, total: number) => void;
  onSegmentComplete?: (id: string, result: EvaluationResult) => void;
  onSegmentError?: (id: string, error: string) => void;
  signal?: AbortSignal;           // 支持外部取消
}

/**
 * 并发批量评估。
 * 
 * 设计决策：前端并发控制而非 Dify 内部迭代
 * - 可实时更新每条的进度和结果
 * - 可随时取消剩余任务
 * - 避免 HTTP 超时（每条独立请求 ~8s，不累积）
 * - 单条失败不影响其他条目
 */
export async function batchEvaluate(
  segments: Array<{ id: string } & EvaluationInput>,
  options: BatchEvaluationOptions = {}
): Promise<void> {
  const {
    concurrency = 3,
    onProgress,
    onSegmentComplete,
    onSegmentError,
    signal,
  } = options;

  let completed = 0;
  const total = segments.length;

  // 信号量：控制并发数
  const semaphore = new Semaphore(concurrency);

  const tasks = segments.map(segment => async () => {
    if (signal?.aborted) return;

    await semaphore.acquire();
    try {
      if (signal?.aborted) return;

      const result = await runEvaluation(segment);
      completed++;
      onProgress?.(completed, total);
      onSegmentComplete?.(segment.id, result);
    } catch (err) {
      completed++;
      const errorMsg = err instanceof Error ? err.message : 'Unknown error';
      onProgress?.(completed, total);
      onSegmentError?.(segment.id, errorMsg);
    } finally {
      semaphore.release();
    }
  });

  await Promise.all(tasks.map(task => task()));
}

// 简易信号量实现
class Semaphore {
  private count: number;
  private queue: Array<() => void> = [];

  constructor(initialCount: number) {
    this.count = initialCount;
  }

  acquire(): Promise<void> {
    if (this.count > 0) {
      this.count--;
      return Promise.resolve();
    }
    return new Promise(resolve => this.queue.push(resolve));
  }

  release(): void {
    if (this.queue.length > 0) {
      const next = this.queue.shift()!;
      next();
    } else {
      this.count++;
    }
  }
}
