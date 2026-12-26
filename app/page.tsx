// app/page.tsx
'use client';

import { useState, useRef, useCallback } from 'react';
import { nanoid } from 'nanoid';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import {
  Play,
  Square,
  Plus,
  Trash2,
  Upload,
  Download,
  ChevronRight,
  Zap,
  Info,
} from 'lucide-react';
import { ResultsTable, SummaryPanel } from '@/components/ResultsTable';
import { useEvaluationStore } from '@/lib/evaluation-store';
import {
  batchEvaluate,
  parseCSV,
  readFileAsText,
  type SegmentResult,
} from '@/lib/dify-client';

// ─────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────

const LANGUAGES = [
  'Chinese (Simplified)', 'Chinese (Traditional)', 'English', 'Japanese',
  'Korean', 'Spanish', 'French', 'German', 'Portuguese', 'Italian',
  'Russian', 'Arabic', 'Hindi', 'Dutch', 'Polish', 'Turkish',
  'Vietnamese', 'Thai', 'Indonesian',
];

const MODEL_GROUPS = [
  {
    group: 'Ollama — 本地模型', type: 'ollama',
    models: [
      { value: 'mistral-small3.2:latest', label: 'Mistral Small 3.2',    description: '✦ 默认 · 15GB · 本地运行' },
      { value: 'translategemma:27b',      label: 'TranslateGemma 27B',   description: '翻译专用微调 · 17GB · 本地运行' },
      { value: 'qwen3-vl:8b',             label: 'Qwen3-VL 8B',          description: '6.1GB · 多模态 · 本地运行' },
    ],
  },
  {
    group: 'Ollama — 云端转发 (Cloud)', type: 'ollama_cloud',
    models: [
      { value: 'deepseek-v3.2:cloud',          label: 'DeepSeek V3.2',           description: 'Cloud · 强中英互译' },
      { value: 'deepseek-v3.1:671b-cloud',     label: 'DeepSeek V3.1 671B',      description: 'Cloud · 旗舰推理' },
      { value: 'qwen3.5:397b-cloud',           label: 'Qwen3.5 397B',            description: 'Cloud · 超大参数 · 优秀CJK' },
      { value: 'qwen3-vl:235b-instruct-cloud', label: 'Qwen3-VL 235B',           description: 'Cloud · 多模态旗舰' },
      { value: 'qwen3-coder-next:cloud',       label: 'Qwen3-Coder Next',        description: 'Cloud · 代码翻译专项' },
      { value: 'glm-5:cloud',                  label: 'GLM-5',                   description: 'Cloud · 智谱AI旗舰' },
      { value: 'glm-4.7:cloud',                label: 'GLM-4.7',                 description: 'Cloud · 智谱AI · 均衡' },
      { value: 'kimi-k2.5:cloud',              label: 'Kimi K2.5',               description: 'Cloud · 月之暗面 · 长文本' },
      { value: 'minimax-m2.5:cloud',           label: 'MiniMax M2.5',            description: 'Cloud · MiniMax · 多语言' },
      { value: 'mistral-large-3:675b-cloud',   label: 'Mistral Large 3 675B',    description: 'Cloud · 欧洲语言专长' },
      { value: 'devstral-2:123b-cloud',        label: 'Devstral 2 123B',         description: 'Cloud · 技术文档翻译' },
      { value: 'gpt-oss:120b-cloud',           label: 'GPT-OSS 120B',            description: 'Cloud · OpenAI开源版' },
      { value: 'gemma3:27b-cloud',             label: 'Gemma 3 27B',             description: 'Cloud · Google · 高效' },
    ],
  },
  {
    group: 'OpenAI', type: 'cloud',
    models: [
      { value: 'gpt-4.1',     label: 'GPT-4.1',    description: 'Fast · Highly intelligent · Largest context' },
      { value: 'gpt-4o',      label: 'GPT-4o',      description: 'Multimodal flagship · Great multilingual' },
      { value: 'gpt-4o-mini', label: 'GPT-4o Mini', description: 'Lightweight · Cost-efficient' },
      { value: 'o3-mini',     label: 'o3-mini',      description: 'Reasoning-focused · Complex evaluations' },
    ],
  },
  {
    group: 'Anthropic', type: 'cloud',
    models: [
      { value: 'claude-sonnet-4-5', label: 'Claude Sonnet 4.5', description: 'Balanced speed & quality · Strong reasoning' },
      { value: 'claude-opus-4',     label: 'Claude Opus 4',     description: 'Most capable · Best for nuanced texts' },
      { value: 'claude-haiku-4-5',  label: 'Claude Haiku 4.5',  description: 'Ultra-fast · Budget-friendly' },
    ],
  },
  {
    group: 'Google', type: 'cloud',
    models: [
      { value: 'gemini-2.5-pro',   label: 'Gemini 2.5 Pro',   description: 'Strong multilingual · Deep context' },
      { value: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash', description: 'Speed-optimized · Efficient batching' },
    ],
  },
  {
    group: 'DeepSeek', type: 'api_compat',
    models: [
      { value: 'deepseek-chat',     label: 'DeepSeek-V3', description: 'Excellent Chinese↔English · Low cost' },
      { value: 'deepseek-reasoner', label: 'DeepSeek-R1', description: 'Chain-of-thought reasoning · High accuracy' },
    ],
  },
  {
    group: 'Qwen (Alibaba)', type: 'api_compat',
    models: [
      { value: 'qwen-max',             label: 'Qwen-Max',   description: 'Flagship · Best for CJK languages' },
      { value: 'qwen-plus',            label: 'Qwen-Plus',  description: 'Balanced quality & speed' },
      { value: 'qwen-turbo',           label: 'Qwen-Turbo', description: 'Ultra-fast · Cost-efficient' },
      { value: 'qwen2.5-72b-instruct', label: 'Qwen2.5-72B',description: 'Open-source powerhouse · Self-hostable' },
    ],
  },
];

interface InputSegment {
  id: string;
  source: string;
  target: string;
}

// ─────────────────────────────────────────────
// Manual Input Segment Row
// ─────────────────────────────────────────────

function SegmentInput({
  segment,
  index,
  onUpdate,
  onRemove,
  showRemove,
}: {
  segment: InputSegment;
  index: number;
  onUpdate: (id: string, field: 'source' | 'target', value: string) => void;
  onRemove: (id: string) => void;
  showRemove: boolean;
}) {
  return (
    <div className="grid grid-cols-2 gap-3 relative group">
      <div className="relative">
        <Textarea
          placeholder="Enter source text here..."
          value={segment.source}
          onChange={e => onUpdate(segment.id, 'source', e.target.value)}
          className="min-h-[100px] resize-none text-sm leading-relaxed"
        />
        <span className="absolute bottom-2 right-3 text-xs text-muted-foreground tabular-nums">
          {segment.source.length}
        </span>
      </div>
      <div className="relative">
        <Textarea
          placeholder="Enter translation text here..."
          value={segment.target}
          onChange={e => onUpdate(segment.id, 'target', e.target.value)}
          className="min-h-[100px] resize-none text-sm leading-relaxed"
        />
        <span className="absolute bottom-2 right-3 text-xs text-muted-foreground tabular-nums">
          {segment.target.length}
        </span>
      </div>
      {showRemove && (
        <button
          onClick={() => onRemove(segment.id)}
          className="absolute -right-8 top-1/2 -translate-y-1/2 p-1.5 rounded-md opacity-0 group-hover:opacity-100 transition-opacity hover:bg-destructive/10 text-muted-foreground hover:text-destructive"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────
// Main Page
// ─────────────────────────────────────────────

export default function EvaluatePage() {
  // Store
  const {
    sourceLang, targetLang, guidelines, selectedModel,
    segments, status, progress, stats,
    setConfig, setSegments, clearSegments,
    updateSegmentStatus, updateSegmentResult, updateSegmentError,
    setProgress, setStatus, setAbortController, cancelEvaluation,
  } = useEvaluationStore();

  // Local input state (before evaluation is triggered)
  const [inputSegments, setInputSegments] = useState<InputSegment[]>([
    { id: nanoid(), source: '', target: '' },
    { id: nanoid(), source: '', target: '' },
  ]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const isRunning = status === 'running';
  const hasResults = segments.length > 0;

  // ── Input handlers ──
  const addSegment = () => {
    setInputSegments(prev => [...prev, { id: nanoid(), source: '', target: '' }]);
  };

  const updateInputSegment = (id: string, field: 'source' | 'target', value: string) => {
    setInputSegments(prev =>
      prev.map(s => s.id === id ? { ...s, [field]: value } : s)
    );
  };

  const removeInputSegment = (id: string) => {
    setInputSegments(prev => prev.filter(s => s.id !== id));
  };

  // ── CSV Upload ──
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const content = await readFileAsText(file);
      const rows = parseCSV(content);
      const newSegments = rows.map(row => ({
        id: nanoid(),
        source: row.source_text,
        target: row.target_text,
      }));
      setInputSegments(newSegments);
    } catch (err) {
      console.error('Failed to parse CSV:', err);
    }

    // Reset file input
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // ── Export results as CSV ──
  const exportCSV = () => {
    const completed = segments.filter(s => s.status === 'completed' && s.result);
    if (!completed.length) return;

    const header = 'Source,Target,Score,Verdict,Comments,Corrected,Critical,Major,Minor,Accuracy,Fluency,Style,Formatting\n';
    const rows = completed.map(s => {
      const r = s.result!;
      const esc = (v: string) => `"${String(v).replace(/"/g, '""')}"`;
      return [
        esc(s.source_text),
        esc(s.target_text),
        r.score,
        r.verdict,
        esc(r.comments),
        esc(r.corrected_text),
        r.critical_count,
        r.major_count,
        r.minor_count,
        r.dimension_scores.accuracy,
        r.dimension_scores.fluency,
        r.dimension_scores.style,
        r.dimension_scores.formatting,
      ].join(',');
    });

    const now = new Date();
    const datePart = now.toISOString().slice(0, 10);
    const timePart = now.toTimeString().slice(0, 8).replace(/:/g, '-');
    const modelSlug = selectedModel.replace(/[^a-zA-Z0-9._-]/g, '-').replace(/-+/g, '-');
    const filename = `${modelSlug}_${datePart}_${timePart}.csv`;

    const bom = '\uFEFF';
    const blob = new Blob([bom + header + rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  // ── Start Evaluation ──
  const startEvaluation = useCallback(async () => {
    const validSegments = inputSegments.filter(s => s.source.trim() && s.target.trim());
    if (!validSegments.length || !sourceLang || !targetLang) return;

    // Build segment list
    const evalSegments: SegmentResult[] = validSegments.map(s => ({
      id: s.id,
      source_text: s.source,
      target_text: s.target,
      source_lang: sourceLang,
      target_lang: targetLang,
      guidelines,
      status: 'pending',
    }));

    clearSegments();
    setSegments(evalSegments);
    setProgress(0, evalSegments.length);
    setStatus('running');

    const controller = new AbortController();
    setAbortController(controller);

    await batchEvaluate(
      evalSegments.map(s => ({
        id: s.id,
        source_text: s.source_text,
        target_text: s.target_text,
        source_lang: s.source_lang,
        target_lang: s.target_lang,
        guidelines: s.guidelines,
      })),
      {
        concurrency: 3,
        signal: controller.signal,
        onProgress: (completed, total) => setProgress(completed, total),
        onSegmentComplete: (id, result) => {
          updateSegmentStatus(id, 'completed');
          updateSegmentResult(id, result);
        },
        onSegmentError: (id, error) => updateSegmentError(id, error),
      }
    );

    if (!controller.signal.aborted) {
      setStatus('completed');
    }
    setAbortController(null);
  }, [inputSegments, sourceLang, targetLang, guidelines]);

  // Computed totals for display
  const totalChars = inputSegments.reduce(
    (acc, s) => ({
      source: acc.source + s.source.length,
      target: acc.target + s.target.length,
    }),
    { source: 0, target: 0 }
  );

  const canEvaluate = inputSegments.some(s => s.source.trim() && s.target.trim())
    && !!sourceLang && !!targetLang;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-background sticky top-0 z-40">
        <div className="container mx-auto px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-md bg-primary flex items-center justify-center">
              <Zap className="w-4 h-4 text-primary-foreground" />
            </div>
            <span className="font-semibold text-sm">TranslateEval</span>
            <ChevronRight className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">Evaluate</span>
          </div>
          <div className="flex items-center gap-2">
          </div>
        </div>
      </header>

      {/* Hero */}
      <div className="container mx-auto px-6 py-8">
        <h1 className="text-3xl font-bold tracking-tight mb-1">
          Evaluate & fix{' '}
          <span className="text-emerald-600">✓</span>{' '}
          the quality of translation
        </h1>
        <p className="text-muted-foreground">
          Enter your text or{' '}
          <button
            onClick={() => fileInputRef.current?.click()}
            className="text-primary underline-offset-4 hover:underline font-medium"
          >
            upload a CSV
          </button>{' '}
          file to evaluate translation quality
        </p>
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv"
          className="hidden"
          onChange={handleFileUpload}
        />
      </div>

      {/* Main layout: Left (2/3) + Right (1/3) */}
      <div className="container mx-auto px-6 pb-16">
        <div className="grid grid-cols-3 gap-6">

          {/* ── LEFT COLUMN ── */}
          <div className="col-span-2 space-y-6">

            {/* Language selectors */}
            <div className="grid grid-cols-2 gap-3">
              <Select value={sourceLang} onValueChange={v => setConfig({ sourceLang: v })}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose source text language" />
                </SelectTrigger>
                <SelectContent>
                  {LANGUAGES.map(lang => (
                    <SelectItem key={lang} value={lang}>{lang}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={targetLang} onValueChange={v => setConfig({ targetLang: v })}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose target text language" />
                </SelectTrigger>
                <SelectContent>
                  {LANGUAGES.map(lang => (
                    <SelectItem key={lang} value={lang}>{lang}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Column headers */}
            <div className="grid grid-cols-2 gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Source Text
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Translation
                </span>
              </div>
            </div>

            {/* Input segments */}
            <div className="space-y-3">
              {inputSegments.map((segment, index) => (
                <SegmentInput
                  key={segment.id}
                  segment={segment}
                  index={index}
                  onUpdate={updateInputSegment}
                  onRemove={removeInputSegment}
                  showRemove={inputSegments.length > 1}
                />
              ))}
            </div>

            <Button
              variant="ghost"
              size="sm"
              onClick={addSegment}
              className="gap-2 text-muted-foreground hover:text-foreground"
            >
              <Plus className="w-4 h-4" />
              Add Segment
            </Button>

            {/* CSV Drop Zone */}
            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed rounded-lg p-10 text-center cursor-pointer hover:border-primary/50 hover:bg-muted/30 transition-all"
            >
              <Upload className="w-8 h-8 mx-auto mb-3 text-muted-foreground" />
              <p className="text-sm text-muted-foreground mb-1">
                Drag and drop a CSV file, or click to select
              </p>
              <Button variant="outline" size="sm" className="mt-2 pointer-events-none">
                Browse Files
              </Button>
              <p className="text-xs text-muted-foreground mt-2">
                Only CSV files are supported · With source and target columns
              </p>
            </div>

            {/* Results Table */}
            {hasResults && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold">Translation Quality Evaluation Results</h2>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Info className="w-3.5 h-3.5" />
                    Even sophisticated LLMs can make mistakes. Use results carefully.
                  </div>
                </div>
                <ResultsTable segments={segments} />
              </div>
            )}
          </div>

          {/* ── RIGHT COLUMN ── */}
          <div className="space-y-4">

            {/* Model Selection */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Select LLM</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Select
                  value={selectedModel}
                  onValueChange={v => setConfig({ selectedModel: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {MODEL_GROUPS.map(group => (
                      <div key={group.group}>
                        <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                          {group.group}
                        </div>
                        {group.models.map(model => (
                          <SelectItem key={model.value} value={model.value}>
                            <div>
                              <div className="font-medium">{model.label}</div>
                              <div className="text-xs text-muted-foreground">{model.description}</div>
                            </div>
                          </SelectItem>
                        ))}
                      </div>
                    ))}
                  </SelectContent>
                </Select>

                <div>
                  <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2 block">
                    Guidelines (optional)
                  </Label>
                  <Textarea
                    placeholder="Context, Style Guide, Glossary etc."
                    value={guidelines}
                    onChange={e => setConfig({ guidelines: e.target.value })}
                    className="min-h-[100px] text-sm resize-none"
                  />
                </div>

                <Separator />

                {/* Character counts */}
                <div className="space-y-1.5 text-sm">
                  {[
                    ['Source Characters', totalChars.source],
                    ['Target Characters', totalChars.target],
                    ['Total Characters', totalChars.source + totalChars.target],
                    ['Segments', inputSegments.length],
                  ].map(([label, value]) => (
                    <div key={label} className="flex justify-between text-muted-foreground">
                      <span>{label}</span>
                      <span className="font-semibold text-foreground tabular-nums">{value}</span>
                    </div>
                  ))}
                </div>

                {/* CTA Button */}
                {isRunning ? (
                  <Button
                    variant="destructive"
                    className="w-full gap-2"
                    onClick={cancelEvaluation}
                  >
                    <Square className="w-4 h-4" />
                    Cancel Evaluation
                  </Button>
                ) : (
                  <Button
                    className="w-full gap-2"
                    disabled={!canEvaluate}
                    onClick={startEvaluation}
                  >
                    <Play className="w-4 h-4" />
                    Evaluate Translation Quality
                  </Button>
                )}

                {!canEvaluate && !isRunning && (
                  <p className="text-xs text-muted-foreground text-center">
                    Select languages and add text to begin
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Summary Panel */}
            <SummaryPanel stats={stats} progress={progress} status={status} selectedModel={selectedModel} onExportCSV={exportCSV} />

            {/* Score Legend */}
            <Card>
              <CardContent className="pt-4 space-y-3">
                {[
                  {
                    range: '91–100',
                    label: 'Publish-Ready',
                    desc: 'Ready for use with minimal or no edits.',
                    color: 'bg-emerald-500',
                  },
                  {
                    range: '70–90',
                    label: 'Flawed',
                    desc: 'Understandable but contains noticeable issues. Requires human review.',
                    color: 'bg-amber-400',
                  },
                  {
                    range: '1–69',
                    label: 'Unusable',
                    desc: 'Difficult to understand. Regenerate or assign for full human translation.',
                    color: 'bg-rose-500',
                  },
                ].map(item => (
                  <div key={item.label} className="flex gap-3">
                    <div className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${item.color}`} />
                    <div>
                      <p className="text-sm font-medium">
                        {item.range} — {item.label}
                      </p>
                      <p className="text-xs text-muted-foreground leading-relaxed">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
