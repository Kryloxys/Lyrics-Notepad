import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  LyricAnalysisResult,
  RhymeMode,
  RhymeSearchResult,
  WorkerRequest,
  WorkerResponse,
} from './types';

export interface AsyncPhoneticsState {
  isReady: boolean;
  isAnalyzing: boolean;
  dictionarySize: number;
  analysis: LyricAnalysisResult | null;
  searchResult: RhymeSearchResult | null;
  isSearching: boolean;
  error: string | null;
  analyze: (text: string, mode: RhymeMode, filterStopwords: boolean) => void;
  searchRhymes: (query: string) => void;
}

export function useAsyncPhonetics(): AsyncPhoneticsState {
  const workerRef = useRef<Worker | null>(null);
  const analysisReqIdRef = useRef(0);
  const searchReqIdRef = useRef(0);
  const debounceTimerRef = useRef<number | null>(null);
  const pendingAnalysisRef = useRef<{
    text: string;
    mode: RhymeMode;
    filterStopwords: boolean;
  } | null>(null);

  const [isReady, setIsReady] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [dictionarySize, setDictionarySize] = useState(0);
  const [analysis, setAnalysis] = useState<LyricAnalysisResult | null>(null);
  const [searchResult, setSearchResult] = useState<RhymeSearchResult | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const worker = new Worker(new URL('./rhymeWorker.ts', import.meta.url), {
      type: 'module',
    });
    workerRef.current = worker;

    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const msg = event.data;
      if (msg.type === 'READY') {
        setIsReady(true);
        setDictionarySize(msg.entryCount);
        setError(null);

        if (pendingAnalysisRef.current) {
          const { text, mode, filterStopwords } = pendingAnalysisRef.current;
          pendingAnalysisRef.current = null;
          const reqId = ++analysisReqIdRef.current;
          setIsAnalyzing(true);
          worker.postMessage({
            type: 'ANALYZE',
            requestId: reqId,
            text,
            mode,
            filterStopwords,
          } satisfies WorkerRequest);
        }
        return;
      }

      if (msg.type === 'ANALYSIS_RESULT') {
        // Drop stale async responses from superseded keystrokes
        if (msg.result.requestId === analysisReqIdRef.current) {
          setAnalysis(msg.result);
          setIsAnalyzing(false);
        }
        return;
      }

      if (msg.type === 'RHYME_SEARCH_RESULT') {
        if (msg.result.requestId === searchReqIdRef.current) {
          setSearchResult(msg.result);
          setIsSearching(false);
        }
        return;
      }

      if (msg.type === 'ERROR') {
        setError(msg.message);
        setIsAnalyzing(false);
        setIsSearching(false);
      }
    };

    worker.onerror = (err) => {
      setError(err.message || 'Phonetic worker crashed');
      setIsAnalyzing(false);
      setIsSearching(false);
    };

    worker.postMessage({ type: 'INIT' } satisfies WorkerRequest);

    return () => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  const analyze = useCallback(
    (text: string, mode: RhymeMode, filterStopwords: boolean) => {
      if (!workerRef.current) return;

      if (!isReady) {
        pendingAnalysisRef.current = { text, mode, filterStopwords };
        setIsAnalyzing(true);
        return;
      }

      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }

      setIsAnalyzing(true);
      debounceTimerRef.current = window.setTimeout(() => {
        const worker = workerRef.current;
        if (!worker) return;
        const reqId = ++analysisReqIdRef.current;
        worker.postMessage({
          type: 'ANALYZE',
          requestId: reqId,
          text,
          mode,
          filterStopwords,
        } satisfies WorkerRequest);
      }, 45);
    },
    [isReady]
  );

  const searchRhymes = useCallback((query: string) => {
    const worker = workerRef.current;
    if (!worker) return;
    const trimmed = query.trim();
    if (!trimmed) {
      ++searchReqIdRef.current;
      setSearchResult(null);
      setIsSearching(false);
      return;
    }
    const reqId = ++searchReqIdRef.current;
    setIsSearching(true);
    worker.postMessage({
      type: 'FIND_RHYMES',
      requestId: reqId,
      query: trimmed,
      limit: 48,
    } satisfies WorkerRequest);
  }, []);

  return {
    isReady,
    isAnalyzing,
    dictionarySize,
    analysis,
    searchResult,
    isSearching,
    error,
    analyze,
    searchRhymes,
  };
}
