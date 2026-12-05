import { getDailyModifierTexts } from '../core';
import type { DailyModifierId } from '../core/types';
import { getDivisionTierKey, translate } from '../i18n';

export type DailyShareLang = 'es' | 'en';

export interface DailyShareInput {
  dateKey: string;
  modifierId: DailyModifierId;
  matchesWon: number;
  divisionsCleared: number;
  division?: number;
  isInfiniteMode?: boolean;
  infiniteSeason?: number;
  formattedTotalPeligro: string;
  currentStreak: number;
  lang: DailyShareLang;
  origin?: string;
}

export interface DailySharePayload {
  title: string;
  text: string;
}

export type ShareOutcome = 'shared' | 'copied' | 'cancelled' | 'failed';

export function buildDailySharePayload(input: DailyShareInput): DailySharePayload {
  const {
    dateKey,
    modifierId,
    matchesWon,
    divisionsCleared,
    division,
    isInfiniteMode = false,
    infiniteSeason,
    formattedTotalPeligro,
    currentStreak,
    lang,
  } = input;

  const tr = (
    key: Parameters<typeof translate>[1],
    params?: Parameters<typeof translate>[2]
  ) => translate(lang, key, params);

  const safeWins = Math.max(0, Math.round(matchesWon));
  const safeDivsCleared = Math.max(0, Math.round(divisionsCleared));
  const isVictory = isInfiniteMode || safeDivsCleared >= 4;

  const localizedMod = getDailyModifierTexts(modifierId, lang);

  let resultLine: string;
  if (isVictory) {
    const season = Math.max(1, Math.round(infiniteSeason ?? safeDivsCleared - 3));
    const tier = tr('divisions.infiniteTier', { season });
    resultLine = tr(
      safeWins === 1 ? 'dailyShare.resultVictoryOne' : 'dailyShare.resultVictoryMany',
      { tier, wins: safeWins }
    );
  } else {
    const reachedDiv = Math.min(4, Math.max(1, Math.round(division ?? safeDivsCleared + 1)));
    const tier = tr(getDivisionTierKey(reachedDiv));
    resultLine = tr(
      safeWins === 1 ? 'dailyShare.resultDivisionOne' : 'dailyShare.resultDivisionMany',
      { tier, wins: safeWins }
    );
  }

  const lines: string[] = [
    tr('dailyShare.header', { date: dateKey }),
    tr('dailyShare.mutatorLine', { mutator: localizedMod.title }),
    resultLine,
    tr('dailyShare.dangerLine', { danger: formattedTotalPeligro }),
  ];

  const safeStreak = Math.max(0, Math.round(currentStreak));
  if (safeStreak > 0) {
    lines.push(
      tr(safeStreak === 1 ? 'dailyShare.streakOne' : 'dailyShare.streakMany', {
        streak: safeStreak,
      })
    );
  }

  const resolvedOrigin =
    input.origin ??
    (typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '');
  if (resolvedOrigin) {
    lines.push(resolvedOrigin);
  }

  return {
    title: tr('dailyShare.title', { date: dateKey }),
    text: lines.join('\n'),
  };
}

function isMobileShareEnvironment(): boolean {
  if (typeof navigator === 'undefined') return false;
  const uaData = (navigator as Navigator & { userAgentData?: { mobile?: boolean } })
    .userAgentData;
  if (typeof uaData?.mobile === 'boolean') {
    return uaData.mobile;
  }
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)) {
    return true;
  }
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(pointer: coarse)').matches;
  }
  return false;
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === 'function'
  ) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback to execCommand below
    }
  }

  if (typeof document === 'undefined') return false;
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export async function shareDailyResult(payload: DailySharePayload): Promise<ShareOutcome> {
  const canNativeShare =
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    isMobileShareEnvironment();

  if (canNativeShare) {
    try {
      await navigator.share({
        title: payload.title,
        text: payload.text,
      });
      return 'shared';
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return 'cancelled';
      }
      // Fallback to clipboard if native share fails
    }
  }

  const copied = await copyTextToClipboard(payload.text);
  return copied ? 'copied' : 'failed';
}
