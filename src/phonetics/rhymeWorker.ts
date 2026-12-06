import { dictionary as rawDictionary } from 'cmu-pronouncing-dictionary';
import {
  analyzeLyrics,
  buildParsedDictionary,
  findRhymesForWord,
  type ParsedDictionary,
} from './engine';
import type { WorkerRequest, WorkerResponse } from './types';

let parsedDict: ParsedDictionary | null = null;

function ensureDictionary(): ParsedDictionary {
  if (!parsedDict) {
    const start = performance.now();
    parsedDict = buildParsedDictionary(rawDictionary);
    const loadTimeMs = Math.round(performance.now() - start);
    const readyMsg: WorkerResponse = {
      type: 'READY',
      entryCount: parsedDict.wordCount,
      loadTimeMs,
    };
    self.postMessage(readyMsg);
  }
  return parsedDict;
}

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const msg = event.data;
  try {
    if (msg.type === 'INIT') {
      ensureDictionary();
      return;
    }

    const dict = ensureDictionary();

    if (msg.type === 'ANALYZE') {
      const result = analyzeLyrics(dict, msg.text, {
        requestId: msg.requestId,
        mode: msg.mode,
        filterStopwords: msg.filterStopwords,
      });
      const response: WorkerResponse = {
        type: 'ANALYSIS_RESULT',
        result,
      };
      self.postMessage(response);
      return;
    }

    if (msg.type === 'FIND_RHYMES') {
      const result = findRhymesForWord(
        dict,
        msg.query,
        msg.requestId,
        msg.limit ?? 48
      );
      const response: WorkerResponse = {
        type: 'RHYME_SEARCH_RESULT',
        result,
      };
      self.postMessage(response);
    }
  } catch (err) {
    const errorMsg: WorkerResponse = {
      type: 'ERROR',
      message: err instanceof Error ? err.message : 'Phonetic worker error',
    };
    self.postMessage(errorMsg);
  }
};
