// lib/evaluation-store.ts
// 全局状态管理 — 使用 Zustand（轻量、无 Provider、支持 devtools）

import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type { EvaluationResult, SegmentResult } from './dify-client';

export type EvaluationStatus = 'idle' | 'running' | 'completed' | 'cancelled';

interface EvaluationStats {
  averageScore: number;
  publishReadyCount: number;
  flawedCount: number;
  unusableCount: number;
  publishReadyPct: number;
  flawedPct: number;
  unusablePct: number;
  totalProcessed: number;
}

interface EvaluationStore {
  // Config
  sourceLang: string;
  targetLang: string;
  guidelines: string;
  selectedModel: string;

  // Segments
  segments: SegmentResult[];

  // Batch progress
  status: EvaluationStatus;
  progress: { completed: number; total: number };
  abortController: AbortController | null;

  // Computed stats (derived from segments)
  stats: EvaluationStats;

  // Actions
  setConfig: (config: Partial<{
    sourceLang: string;
    targetLang: string;
    guidelines: string;
    selectedModel: string;
  }>) => void;

  addSegment: (segment: Omit<SegmentResult, 'status'>) => void;
  setSegments: (segments: SegmentResult[]) => void;
  clearSegments: () => void;

  updateSegmentStatus: (id: string, status: SegmentResult['status']) => void;
  updateSegmentResult: (id: string, result: EvaluationResult) => void;
  updateSegmentError: (id: string, error: string) => void;

  setProgress: (completed: number, total: number) => void;
  setStatus: (status: EvaluationStatus) => void;
  setAbortController: (controller: AbortController | null) => void;

  cancelEvaluation: () => void;
  reset: () => void;
}

function computeStats(segments: SegmentResult[]): EvaluationStats {
  const completed = segments.filter(s => s.status === 'completed' && s.result);
  const total = completed.length;

  if (total === 0) {
    return {
      averageScore: 0,
      publishReadyCount: 0,
      flawedCount: 0,
      unusableCount: 0,
      publishReadyPct: 0,
      flawedPct: 0,
      unusablePct: 0,
      totalProcessed: 0,
    };
  }

  const scores = completed.map(s => s.result!.score);
  const averageScore = Math.round(scores.reduce((a, b) => a + b, 0) / total);

  const publishReadyCount = completed.filter(s => s.result!.verdict === 'Publish-Ready').length;
  const flawedCount = completed.filter(s => s.result!.verdict === 'Flawed').length;
  const unusableCount = completed.filter(s => s.result!.verdict === 'Unusable').length;

  return {
    averageScore,
    publishReadyCount,
    flawedCount,
    unusableCount,
    publishReadyPct: Math.round((publishReadyCount / total) * 100),
    flawedPct: Math.round((flawedCount / total) * 100),
    unusablePct: Math.round((unusableCount / total) * 100),
    totalProcessed: total,
  };
}

export const useEvaluationStore = create<EvaluationStore>()(
  devtools(
    (set, get) => ({
      // Initial state
      sourceLang: '',
      targetLang: '',
      guidelines: '',
      selectedModel: 'mistral-small3.2:latest',
      segments: [],
      status: 'idle',
      progress: { completed: 0, total: 0 },
      abortController: null,
      stats: computeStats([]),

      setConfig: (config) => set(state => ({ ...state, ...config })),

      addSegment: (segment) =>
        set(state => {
          const segments = [...state.segments, { ...segment, status: 'pending' as const }];
          return { segments, stats: computeStats(segments) };
        }),

      setSegments: (segments) =>
        set({ segments, stats: computeStats(segments) }),

      clearSegments: () =>
        set({ segments: [], stats: computeStats([]), progress: { completed: 0, total: 0 } }),

      updateSegmentStatus: (id, status) =>
        set(state => {
          const segments = state.segments.map(s =>
            s.id === id ? { ...s, status } : s
          );
          return { segments, stats: computeStats(segments) };
        }),

      updateSegmentResult: (id, result) =>
        set(state => {
          const segments = state.segments.map(s =>
            s.id === id ? { ...s, status: 'completed' as const, result } : s
          );
          return { segments, stats: computeStats(segments) };
        }),

      updateSegmentError: (id, error) =>
        set(state => {
          const segments = state.segments.map(s =>
            s.id === id
              ? {
                  ...s,
                  status: 'error' as const,
                  error,
                  result: {
                    score: 0,
                    verdict: 'Error' as const,
                    comments: error,
                    corrected_text: '',
                    errors: [],
                    error_count: 0,
                    critical_count: 0,
                    major_count: 0,
                    minor_count: 0,
                    dimension_scores: { accuracy: 0, fluency: 0, style: 0, formatting: 0 },
                    parse_success: false,
                  },
                }
              : s
          );
          return { segments, stats: computeStats(segments) };
        }),

      setProgress: (completed, total) =>
        set({ progress: { completed, total } }),

      setStatus: (status) => set({ status }),

      setAbortController: (controller) => set({ abortController: controller }),

      cancelEvaluation: () => {
        const { abortController } = get();
        abortController?.abort();
        set({ status: 'cancelled', abortController: null });
      },

      reset: () =>
        set({
          segments: [],
          status: 'idle',
          progress: { completed: 0, total: 0 },
          abortController: null,
          stats: computeStats([]),
        }),
    }),
    { name: 'evaluation-store' }
  )
);
