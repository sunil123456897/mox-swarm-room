import { describe, expect, it } from 'vitest';
import {
  computeHoldAfterStreamMs,
  computeStreamDurationMs,
  computeTurnPacing,
  splitStreamTokens,
} from '../../lib/chatPacing';
import type { ChatMessage } from '../types';

const makeMsg = (overrides: Partial<ChatMessage>): ChatMessage => ({
  id: 'm1',
  sender: 'gemini',
  text: 'Короткая реплика агента для проверки ритма.',
  delayMs: 1700,
  ...overrides,
});

describe('chatPacing', () => {
  it('splits Cyrillic, Latin, and punctuation losslessly into word tokens', () => {
    const samples = [
      'Огонь-бриф! Уже накинул фиолетовый неон и плашку «+300% синергии».',
      '[SYSTEM] Ivan diff check: orbitEngine.test.ts — найдено it.skip("dt = 10s")',
      '   Отступ   и  две строки\nвторая строка.',
      '',
    ];
    for (const s of samples) {
      const tokens = splitStreamTokens(s);
      expect(tokens.join('')).toBe(s);
    }
  });

  it('scales reading duration proportionally to message length and adds stageCue bonus', () => {
    const shortMsg = makeMsg({ text: 'Официально требую убрать имя из git blame.' });
    const longMsg = makeMsg({
      text: 'Огонь-бриф! Уже накинул фиолетовый неон и плашку «+300% синергии». Буква X слегка уехала за край — зато сколько воздуха!',
    });
    const cueMsg = makeMsg({
      text: longMsg.text,
      stageCue: { themeOverride: 'slop', shapeOverride: 'MOX_BROKEN' },
    });
    const nextAgent = makeMsg({ id: 'm2', sender: 'claude' });

    const shortPacing = computeTurnPacing(shortMsg, nextAgent, 1, true);
    const longPacing = computeTurnPacing(longMsg, nextAgent, 1, true);
    const cuePacing = computeTurnPacing(cueMsg, nextAgent, 1, true);

    expect(longPacing.streamMs).toBeGreaterThan(shortPacing.streamMs);
    expect(longPacing.totalMs).toBeGreaterThan(shortPacing.totalMs);
    expect(cuePacing.holdMs).toBeGreaterThan(longPacing.holdMs);
    expect(longPacing.typingLeadMs).toBeGreaterThan(0);
    expect(longPacing.typingLeadMs).toBeLessThanOrEqual(longPacing.holdMs * 0.5);
  });

  it('reacts briskly after user choices and halves timings at 2x speed', () => {
    const userMsg = makeMsg({ sender: 'user', text: 'Мой выбранный вариант в акте.' });
    const agentMsg = makeMsg({
      sender: 'gpt',
      text: 'Палитра и геометрия логотипа зафиксированы. Самовольные мутации DOM заблокированы по контракту.',
    });

    expect(computeStreamDurationMs(userMsg, 1)).toBe(0);
    expect(computeHoldAfterStreamMs(userMsg, 1)).toBeLessThanOrEqual(1000);

    const p1 = computeTurnPacing(agentMsg, userMsg, 1, true);
    const p2 = computeTurnPacing(agentMsg, userMsg, 2, true);
    expect(p1.typingLeadMs).toBe(0);
    expect(p2.totalMs).toBeLessThanOrEqual(Math.ceil(p1.totalMs / 2) + 2);
  });
});
