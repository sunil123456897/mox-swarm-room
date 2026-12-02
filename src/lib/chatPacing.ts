import type { ChatMessage } from '../core/types';

export interface TurnPacing {
  readonly streamMs: number;
  readonly holdMs: number;
  readonly totalMs: number;
  readonly typingLeadMs: number;
}

const clamp = (min: number, max: number, value: number): number =>
  Math.max(min, Math.min(max, value));

export function splitStreamTokens(text: string): readonly string[] {
  if (!text) return [];
  return text.match(/^\s+|\S+\s*/g) ?? [text];
}

export function computeStreamDurationMs(msg: ChatMessage | undefined, speed: 1 | 2): number {
  if (!msg || msg.sender === 'user') return 0;
  const base =
    msg.sender === 'system'
      ? clamp(500, 1050, msg.text.length * 9)
      : clamp(900, 2300, msg.text.length * 18);
  return Math.round(base / speed);
}

export function computeHoldAfterStreamMs(
  msg: ChatMessage | undefined,
  speed: 1 | 2,
  isFirstOpening = false,
): number {
  if (!msg) return Math.round(1000 / speed);
  if (msg.sender === 'user') return Math.round(900 / speed);
  if (isFirstOpening) return Math.round(2500 / speed);
  const cueBonus = msg.stageCue ? (msg.sender === 'system' ? 450 : 500) : 0;
  const base =
    msg.sender === 'system'
      ? 1250 + Math.min(700, msg.text.length * 5) + cueBonus
      : 1350 + Math.min(950, msg.text.length * 7) + cueBonus;
  return Math.round(base / speed);
}

export function computeTurnPacing(
  currentMsg: ChatMessage | undefined,
  nextMsg: ChatMessage | undefined,
  speed: 1 | 2,
  currentWasStreamed: boolean,
  isFirstOpening = false,
): TurnPacing {
  const streamMs = currentWasStreamed ? computeStreamDurationMs(currentMsg, speed) : 0;
  const holdMs = computeHoldAfterStreamMs(currentMsg, speed, isFirstOpening);
  const totalMs = streamMs + holdMs;
  const typingLeadMs =
    nextMsg && nextMsg.sender !== 'user'
      ? Math.min(Math.round(720 / speed), Math.round(holdMs * 0.5))
      : 0;
  return { streamMs, holdMs, totalMs, typingLeadMs };
}
