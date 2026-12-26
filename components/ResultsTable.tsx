'use client';
// components/ResultsTable.tsx

import React, { useState, useMemo } from 'react';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Table, TableBody, TableCell, TableHead,
  TableHeader, TableRow,
} from '@/components/ui/table';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Skeleton } from '@/components/ui/skeleton';
import {
  XCircle, Loader2, Copy, Check,
  Download, Search, ChevronDown, FileText,
} from 'lucide-react';
import type { SegmentResult } from '@/lib/dify-client';
import type { EvaluationStats } from '@/lib/evaluation-store';

// ─────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────

type VerdictFilter = 'All Scores' | 'Publish-Ready' | 'Flawed' | 'Unusable' | 'Error';

// ─────────────────────────────────────────────
// Verdict status text
// ─────────────────────────────────────────────

function VerdictStatus({ verdict }: { verdict: string }) {
  if (verdict === 'Publish-Ready') return (
    <span className="inline-flex items-center gap-1.5 text-emerald-600 font-medium text-sm whitespace-nowrap">
      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
      Publish-Ready
    </span>
  );
  if (verdict === 'Flawed') return (
    <span className="inline-flex items-center gap-1.5 text-amber-600 font-medium text-sm whitespace-nowrap">
      <span className="w-2.5 h-2.5 rounded-full bg-amber-400 shrink-0" />
      Flawed
    </span>
  );
  if (verdict === 'Unusable') return (
    <span className="inline-flex items-center gap-1.5 text-rose-600 font-medium text-sm whitespace-nowrap">
      <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0" />
      Unusable
    </span>
  );
  return (
    <span className="inline-flex items-center gap-1.5 text-muted-foreground text-sm whitespace-nowrap">
      <Loader2 className="w-3 h-3 animate-spin" />
      Processing
    </span>
  );
}

// ─────────────────────────────────────────────
// Score circle
// ─────────────────────────────────────────────

function ScoreDisplay({ score, verdict }: { score: number; verdict: string }) {
  const color =
    verdict === 'Publish-Ready' ? 'text-emerald-600' :
    verdict === 'Flawed'        ? 'text-amber-500'   : 'text-rose-600';
  const dot =
    verdict === 'Publish-Ready' ? 'bg-emerald-500' :
    verdict === 'Flawed'        ? 'bg-amber-400'   : 'bg-rose-500';
  return (
    <div className="flex flex-col items-center gap-1">
      <span className={`w-2.5 h-2.5 rounded-full ${dot}`} />
      <span className={`text-base font-bold tabular-nums ${color}`}>{score}</span>
    </div>
  );
}

// ─────────────────────────────────────────────
// Copy Button
// ─────────────────────────────────────────────

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={e => {
        e.stopPropagation();
        navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
      className="p-1 rounded hover:bg-muted transition-colors text-muted-foreground hover:text-foreground shrink-0"
      title="Copy"
    >
      {copied
        ? <Check className="w-3.5 h-3.5 text-emerald-500" />
        : <Copy className="w-3.5 h-3.5" />
      }
    </button>
  );
}

// ─────────────────────────────────────────────
// Summary Panel
// ─────────────────────────────────────────────

export function SummaryPanel({
  stats, progress, status, selectedModel, onExportCSV,
}: {
  stats: EvaluationStats;
  progress: { completed: number; total: number };
  status: string;
  selectedModel: string;
  onExportCSV: () => void;
}) {
  const isRunning = status === 'running';
  const hasResults = stats.totalProcessed > 0;

  const avgVerdict =
    stats.averageScore >= 91 ? 'Publish-Ready' :
    stats.averageScore >= 70 ? 'Flawed' : 'Unusable';

  const avgColor =
    avgVerdict === 'Publish-Ready' ? 'text-emerald-600' :
    avgVerdict === 'Flawed'        ? 'text-amber-500'   : 'text-rose-600';

  const avgDesc =
    avgVerdict === 'Publish-Ready'
      ? 'Ready to publish with minimal edits.'
      : avgVerdict === 'Flawed'
      ? 'Understandable but contains noticeable issues. Requires human review and correction. Use with caution.'
      : 'Fundamental errors. Retranslation needed.';

  return (
    <Card className="sticky top-20">
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-semibold">Summary</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">

        {/* Big score */}
        <div>
          {hasResults ? (
            <>
              <div className={`text-5xl font-bold tabular-nums ${avgColor}`}>
                {stats.averageScore}
                <span className="text-2xl font-normal text-muted-foreground">/100</span>
              </div>
              <p className="text-sm text-muted-foreground mt-2 leading-snug">{avgDesc}</p>
            </>
          ) : (
            <div className="text-muted-foreground text-sm py-3">
              {isRunning ? 'Evaluating…' : 'No results yet'}
            </div>
          )}
        </div>

        {/* Progress bar */}
        {(isRunning || status === 'cancelled') && progress.total > 0 && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>Progress</span>
              <span>{progress.completed} / {progress.total}</span>
            </div>
            <Progress value={(progress.completed / progress.total) * 100} className="h-2" />
          </div>
        )}

        {/* Breakdown */}
        {hasResults && (
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Segments Breakdown
            </p>
            {[
              { label: 'Publish-Ready', count: stats.publishReadyCount, pct: stats.publishReadyPct, bar: 'bg-emerald-500', text: 'text-emerald-700' },
              { label: 'Flawed',        count: stats.flawedCount,       pct: stats.flawedPct,       bar: 'bg-amber-400',  text: 'text-amber-700' },
              { label: 'Unusable',      count: stats.unusableCount,     pct: stats.unusablePct,     bar: 'bg-rose-500',   text: 'text-rose-700' },
            ].map(item => (
              <div key={item.label} className="space-y-1">
                <div className="flex justify-between text-sm">
                  <span className={`font-medium ${item.text}`}>{item.label}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    ({item.count} / {stats.totalProcessed}) {item.pct}%
                  </span>
                </div>
                <div className="h-2 bg-muted rounded-full overflow-hidden">
                  <div
                    className={`h-full ${item.bar} rounded-full transition-all duration-500`}
                    style={{ width: `${item.pct}%` }}
                  />
                </div>
              </div>
            ))}
            <div className="flex justify-between text-sm text-muted-foreground">
              <span>Won't process / Error</span>
              <span className="text-xs tabular-nums">(0 / {stats.totalProcessed}) 0%</span>
            </div>
          </div>
        )}

        {/* Meta */}
        {hasResults && (
          <div className="border-t pt-4 space-y-2 text-sm">
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground shrink-0">Model used:</span>
              <span className="font-medium text-right truncate max-w-[55%]" title={selectedModel}>
                {selectedModel}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Total segments:</span>
              <span className="font-medium">{progress.total}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Processed:</span>
              <span className="font-medium">{stats.totalProcessed}</span>
            </div>
          </div>
        )}

        {/* Download */}
        {hasResults && (
          <Button variant="outline" className="w-full gap-2" onClick={onExportCSV}>
            <Download className="w-4 h-4" />
            Download Summary (CSV)
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

// ─────────────────────────────────────────────
// Main Results Table
// ─────────────────────────────────────────────

interface ResultsTableProps {
  segments: SegmentResult[];
}

export function ResultsTable({ segments }: ResultsTableProps) {
  const [filter, setFilter]       = useState<VerdictFilter>('All Scores');
  const [search, setSearch]       = useState('');
  const [filterOpen, setFilterOpen] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const counts = useMemo(() => {
    const done = segments.filter(s => s.status === 'completed' && s.result);
    return {
      all:      done.length,
      ready:    done.filter(s => s.result!.verdict === 'Publish-Ready').length,
      flawed:   done.filter(s => s.result!.verdict === 'Flawed').length,
      unusable: done.filter(s => s.result!.verdict === 'Unusable').length,
      error:    segments.filter(s => s.status === 'error').length,
    };
  }, [segments]);

  const FILTERS: { label: string; key: VerdictFilter }[] = [
    { label: `All Scores (${counts.all})`,       key: 'All Scores'   },
    { label: `Publish-Ready (${counts.ready})`,  key: 'Publish-Ready'},
    { label: `Flawed (${counts.flawed})`,        key: 'Flawed'       },
    { label: `Unusable (${counts.unusable})`,    key: 'Unusable'     },
    { label: `Error (${counts.error})`,          key: 'Error'        },
  ];

  const filtered = useMemo(() => {
    return segments.filter(s => {
      if (filter !== 'All Scores') {
        if (filter === 'Error' && s.status !== 'error') return false;
        if (filter !== 'Error' && s.result?.verdict !== filter) return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          s.source_text.toLowerCase().includes(q) ||
          s.target_text.toLowerCase().includes(q) ||
          (s.result?.comments ?? '').toLowerCase().includes(q) ||
          (s.result?.corrected_text ?? '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [segments, filter, search]);

  if (segments.length === 0) return null;

  return (
    <TooltipProvider>
      <div className="rounded-xl border overflow-hidden bg-background shadow-sm">

        {/* Toolbar */}
        <div className="flex items-center gap-3 px-4 py-3 border-b bg-muted/20">
          {/* Filter dropdown */}
          <div className="relative">
            <button
              onClick={() => setFilterOpen(v => !v)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-md border bg-background text-sm font-medium hover:bg-muted transition-colors min-w-[170px] justify-between"
            >
              <span>{FILTERS.find(f => f.key === filter)?.label}</span>
              <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
            </button>
            {filterOpen && (
              <div className="absolute top-full left-0 mt-1 z-50 w-52 rounded-md border bg-popover shadow-lg py-1">
                {FILTERS.map(f => (
                  <button
                    key={f.key}
                    onClick={() => { setFilter(f.key); setFilterOpen(false); }}
                    className={`w-full text-left px-3 py-2 text-sm hover:bg-accent transition-colors ${filter === f.key ? 'bg-accent font-semibold' : ''}`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Search */}
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
            <input
              type="text"
              placeholder="Search translations..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 rounded-md border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring placeholder:text-muted-foreground"
            />
          </div>
        </div>

        {/* Disclaimer */}
        <div className="flex items-center gap-2 px-4 py-2.5 border-b bg-muted/10 text-xs text-muted-foreground">
          <FileText className="w-3.5 h-3.5 shrink-0" />
          Even sophisticated LLMs can make mistakes. Use the results carefully.
        </div>

        {/* Table */}
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/20 hover:bg-muted/20">
              <TableHead className="w-10 text-center">#</TableHead>
              <TableHead className="min-w-[160px]">Source</TableHead>
              <TableHead className="min-w-[160px]">Translation</TableHead>
              <TableHead className="w-32 text-center">Status</TableHead>
              <TableHead className="w-16 text-center">Score</TableHead>
              <TableHead className="min-w-[200px]">Comments</TableHead>
              <TableHead className="min-w-[160px]">Corrected</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((segment) => {
              const result    = segment.result;
              const isExpanded = expandedId === segment.id;
              const rowNum    = segments.indexOf(segment) + 1;

              return (
                <React.Fragment key={segment.id}>
                  <TableRow
                    className={`cursor-pointer align-top transition-colors ${isExpanded ? 'bg-blue-50/40' : 'hover:bg-muted/20'}`}
                    onClick={() => setExpandedId(isExpanded ? null : segment.id)}
                  >
                    {/* # */}
                    <TableCell className="text-center text-muted-foreground text-xs font-mono pt-3.5">
                      {rowNum}
                    </TableCell>

                    {/* Source */}
                    <TableCell className="pt-3.5">
                      <p className={`text-sm leading-relaxed ${isExpanded ? '' : 'line-clamp-3'}`}>
                        {segment.source_text}
                      </p>
                    </TableCell>

                    {/* Translation */}
                    <TableCell className="pt-3.5">
                      <p className={`text-sm leading-relaxed text-muted-foreground ${isExpanded ? '' : 'line-clamp-3'}`}>
                        {segment.target_text}
                      </p>
                    </TableCell>

                    {/* Status */}
                    <TableCell className="text-center pt-3.5">
                      {segment.status === 'pending' && (
                        <Badge variant="outline" className="text-xs">Pending</Badge>
                      )}
                      {segment.status === 'processing' && (
                        <Badge variant="secondary" className="gap-1 text-xs">
                          <Loader2 className="w-3 h-3 animate-spin" /> Processing
                        </Badge>
                      )}
                      {segment.status === 'completed' && result && (
                        <VerdictStatus verdict={result.verdict} />
                      )}
                      {segment.status === 'error' && (
                        <span className="inline-flex items-center gap-1 text-rose-500 text-sm font-medium">
                          <XCircle className="w-3.5 h-3.5" /> Error
                        </span>
                      )}
                    </TableCell>

                    {/* Score */}
                    <TableCell className="text-center pt-3.5">
                      {segment.status === 'processing' && (
                        <Skeleton className="h-5 w-8 mx-auto" />
                      )}
                      {segment.status === 'completed' && result && (
                        <ScoreDisplay score={result.score} verdict={result.verdict} />
                      )}
                    </TableCell>

                    {/* Comments */}
                    <TableCell className="pt-3.5">
                      {segment.status === 'processing' && (
                        <div className="space-y-1.5">
                          <Skeleton className="h-3 w-full" />
                          <Skeleton className="h-3 w-4/5" />
                          <Skeleton className="h-3 w-3/5" />
                        </div>
                      )}
                      {segment.status === 'completed' && result && (
                        <p className={`text-xs text-muted-foreground leading-relaxed ${isExpanded ? '' : 'line-clamp-4'}`}>
                          {result.comments}
                        </p>
                      )}
                      {segment.status === 'error' && (
                        <p className="text-xs text-rose-500">{segment.error}</p>
                      )}
                    </TableCell>

                    {/* Corrected */}
                    <TableCell className="pt-3.5">
                      {segment.status === 'completed' && result?.corrected_text && (
                        <div className="flex items-start gap-1">
                          <p className={`text-xs leading-relaxed flex-1 ${isExpanded ? '' : 'line-clamp-3'}`}>
                            {result.corrected_text}
                          </p>
                          <CopyButton text={result.corrected_text} />
                        </div>
                      )}
                    </TableCell>
                  </TableRow>

                  {/* Expanded detail */}
                  {isExpanded && result && segment.status === 'completed' && (
                    <TableRow key={`${segment.id}-exp`} className="bg-blue-50/30 hover:bg-blue-50/30">
                      <TableCell />
                      <TableCell colSpan={6} className="pb-5 pt-2">
                        <div className="space-y-4">

                          {/* Dimension scores */}
                          <div className="grid grid-cols-4 gap-3">
                            {[
                              { label: 'Accuracy',   val: result.dimension_scores.accuracy,   max: 40 },
                              { label: 'Fluency',    val: result.dimension_scores.fluency,    max: 30 },
                              { label: 'Style',      val: result.dimension_scores.style,      max: 20 },
                              { label: 'Formatting', val: result.dimension_scores.formatting, max: 10 },
                            ].map(d => (
                              <div key={d.label} className="bg-white rounded-lg border p-3 space-y-2">
                                <div className="flex justify-between text-xs">
                                  <span className="text-muted-foreground font-medium">{d.label}</span>
                                  <span className="font-bold tabular-nums">
                                    {d.val}
                                    <span className="text-muted-foreground font-normal">/{d.max}</span>
                                  </span>
                                </div>
                                <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-primary rounded-full transition-all"
                                    style={{ width: `${(d.val / d.max) * 100}%` }}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>

                          {/* Error breakdown */}
                          {result.errors && result.errors.length > 0 && (
                            <div className="space-y-2">
                              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                Errors ({result.errors.length})
                              </p>
                              {result.errors.map((err, i) => (
                                <div key={i} className="rounded-lg border bg-white p-3 text-xs space-y-1.5">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className={`font-semibold px-1.5 py-0.5 rounded text-white text-[10px] ${
                                      err.severity === 'CRITICAL'    ? 'bg-rose-600'   :
                                      err.severity === 'MAJOR'       ? 'bg-orange-500' :
                                      err.severity === 'MINOR'       ? 'bg-amber-500'  : 'bg-slate-400'
                                    }`}>
                                      {err.severity}
                                    </span>
                                    <span className="text-muted-foreground border rounded px-1.5 py-0.5 text-[10px] bg-muted/30">
                                      {err.category}
                                    </span>
                                    <span className="text-foreground">{err.description}</span>
                                  </div>
                                  {(err.target_fragment || err.suggested_fix) && (
                                    <div className="flex items-center gap-2 text-muted-foreground mt-1">
                                      {err.target_fragment && (
                                        <span className="line-through text-rose-500">{err.target_fragment}</span>
                                      )}
                                      {err.suggested_fix && (
                                        <>
                                          <span>→</span>
                                          <span className="text-emerald-700 font-medium">{err.suggested_fix}</span>
                                        </>
                                      )}
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </React.Fragment>
              );
            })}
          </TableBody>
        </Table>

        {filtered.length === 0 && segments.length > 0 && (
          <div className="text-center py-12 text-muted-foreground text-sm">
            No segments match the current filter.
          </div>
        )}
      </div>
    </TooltipProvider>
  );
}
