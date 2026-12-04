export type AgentId = 'gpt' | 'claude' | 'gemini' | 'grok';
export type SenderId = AgentId | 'user' | 'system';
export type TabId = 'sim' | 'workflow' | 'stack';
export type StabilityTier = 'fragile' | 'recovering' | 'rock_solid';
export type EndingId = 'studio_ship' | 'purple_slop' | 'overengineered_void' | 'chaos_rebel';
export type VisualTheme = 'slop' | 'cleanup' | 'austere' | 'studio' | 'collapsed';
export type LayerStatus = 'pending' | 'ok' | 'slop' | 'sabotage' | 'chaos';
export type ChoiceIntent = 'spec' | 'slop' | 'sabotage' | 'chaos';
export type ProofsMode = 'hidden' | 'verified' | 'fake_hype' | 'broken_404';
export type AudioCue =
  'msg' | 'choice' | 'chaos' | 'ending' | 'mutate' | 'snap' | 'ripple' | 'morph';

export interface StageCue {
  readonly themeOverride?: VisualTheme | 'normal';
  readonly chaosBtnLabel?: string;
  readonly chaosBtnDisabled?: boolean;
  readonly brandOverride?: string;
  readonly shapeOverride?: string;
  readonly stabilityOverride?: 'nan' | 'sticker_ok' | 'hidden' | 'normal';
  readonly stampText?: string;
  readonly autoChaosImpulse?: number;
  readonly autoChaosMsgId?: string;
  readonly bloatFps?: number;
}

export interface BuildLayerPill {
  readonly id: string;
  readonly label: string;
  readonly status: LayerStatus;
}

export interface AgentProfile {
  readonly id: AgentId;
  readonly name: string;
  readonly role: string;
  readonly quirk: string;
  readonly color: string;
}

export interface SimMetrics {
  readonly craft: number;
  readonly rigor: number;
  readonly chaos: number;
}

export interface ChatMessage {
  readonly id: string;
  readonly sender: SenderId;
  readonly text: string;
  readonly delayMs: number;
  readonly tone?: 'normal' | 'error' | 'ban' | 'success';
  readonly ephemeral?: true;
  readonly stageCue?: StageCue;
}

export interface ChoiceOption {
  readonly id: string;
  readonly intent: ChoiceIntent;
  readonly label: string;
  readonly toneTag: string;
  readonly delta: Readonly<Partial<SimMetrics>>;
  readonly userText: string;
  readonly reactions: readonly ChatMessage[];
}

export interface ActSpec {
  readonly index: number;
  readonly title: string;
  readonly opening: readonly ChatMessage[];
  readonly choices: readonly [ChoiceOption, ChoiceOption, ChoiceOption];
}

export interface EndingSpec {
  readonly id: EndingId;
  readonly title: string;
  readonly badge: string;
  readonly verdict: string;
  readonly theme: VisualTheme;
  readonly closing: readonly ChatMessage[];
}

export interface ChaosInjection {
  readonly id: string;
  readonly actIndex: number;
  readonly afterMsgIndex: number;
  readonly tier: StabilityTier;
  readonly messages: readonly ChatMessage[];
}

export interface SimState {
  readonly choices: readonly string[];
  readonly revealedCount: number;
  readonly chaosEvents: readonly ChaosInjection[];
  readonly lastChaosAtMs: number;
  readonly chaosCountTotal: number;
  readonly unlockedEndings: readonly EndingId[];
  readonly runEpoch: number;
  readonly triggeredWords: readonly string[];
  readonly spamTierHit: number;
}

export type SimAction =
  | { readonly type: 'CHOOSE'; readonly choiceId: string }
  | { readonly type: 'REVEAL_NEXT' }
  | { readonly type: 'SKIP_REVEAL' }
  | { readonly type: 'REWIND'; readonly targetActIndex: number }
  | { readonly type: 'TRIGGER_CHAOS'; readonly nowMs: number; readonly energy: number }
  | { readonly type: 'SANDBOX_WORD_REACT'; readonly word: string }
  | { readonly type: 'CHAOS_SPAM'; readonly count: number }
  | { readonly type: 'JUMP_ENDING'; readonly endingId: EndingId }
  | { readonly type: 'UNLOCK_ALL_ENDINGS' }
  | { readonly type: 'RESTART' };

export interface OrbitParams {
  readonly mode: 'slop' | 'orbit' | 'resonance' | 'glyph';
  readonly shape?: string;
  readonly harmonics?: number;
  readonly gravity: number;
  readonly swirl: number;
  readonly damping: number;
  readonly jitter: number;
  readonly containment: number;
  readonly palette: readonly [string, string, string];
  readonly speedScale: number;
}

export interface BuildVisualState {
  readonly theme: VisualTheme;
  readonly stabilityTier: StabilityTier;
  readonly stabilityScore: number;
  readonly actProgress: number;
  readonly headline: string;
  readonly subtitle: string;
  readonly statusTag: string;
  readonly patchNote: string;
  readonly layers: readonly BuildLayerPill[];
  readonly kpiMode: 'fake_slop' | 'verified_studio';
  readonly proofsMode: ProofsMode;
  readonly proofsRevealed: boolean;
  readonly activeCue: StageCue;
  readonly sandboxUnlocked: boolean;
  readonly orbit: OrbitParams;
}

export interface SimProjection {
  readonly currentActIndex: number;
  readonly metrics: SimMetrics;
  readonly ending: EndingSpec | null;
  readonly timeline: readonly ChatMessage[];
  readonly visibleMessages: readonly ChatMessage[];
  readonly nextSpeaker: SenderId | null;
  readonly isRevealing: boolean;
  readonly activeChoices: readonly [ChoiceOption, ChoiceOption, ChoiceOption] | null;
  readonly build: BuildVisualState;
}

export interface FourierTerm3D {
  readonly freq: number;
  readonly ux: number;
  readonly uy: number;
  readonly uz: number;
  readonly vx: number;
  readonly vy: number;
  readonly vz: number;
  readonly radius: number;
}

export interface UnifiedFourierData {
  readonly shape: string;
  readonly cx: number;
  readonly cy: number;
  readonly cz: number;
  readonly minY: number;
  readonly maxY: number;
  readonly halfZ: number;
  readonly maxFreq: number;
  readonly rawA: Float32Array;
  readonly rawB: Float32Array;
  readonly sampleCount: number;
  readonly sampleXs: Float32Array;
  readonly sampleYs: Float32Array;
  readonly sampleZs: Float32Array;
  readonly penUp: Uint8Array;
  readonly faceTwin: Int32Array;
  readonly terms: readonly FourierTerm3D[];
}

export interface Camera3D {
  readonly yaw: number;
  readonly pitch: number;
  readonly focal: number;
  readonly zoom?: number;
}

export interface ProjectedPt {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  readonly z: number;
}

export interface FourierStateSnapshot {
  readonly phase: number;
  readonly drawProgress: number;
  readonly morphProgress: number;
  readonly isMorphing: boolean;
  readonly displayHarmonics: number;
  readonly chaosEnergy: number;
  readonly trauma: number;
  readonly hitStopRemaining: number;
  readonly harmonics: number;
  readonly escapeRatio: number;
  readonly curve: UnifiedFourierData;
}

export interface FourierEngine {
  setAspect(aspect: number): void;
  step(dtSec: number, params: OrbitParams): void;
  resetDraw(initialProgress?: number): void;
  injectChaos(strength: number): number;
  pulseAt(x: number, y: number, strength: number, z?: number): number;
  getCurve(shape: string): UnifiedFourierData;
  evalCurveBuffers(
    activeH: number,
    xsOut: Float32Array,
    ysOut: Float32Array,
    zsOut: Float32Array,
  ): void;
  snapshot(): FourierStateSnapshot;
}

export interface ReelAudioSession {
  readonly stream: MediaStream;
  stop(): void;
}

export interface AudioSynth {
  setEnabled(enabled: boolean): boolean;
  play(cue: AudioCue, intensity?: number, variant?: string): void;
  playHarmonicScrub?(n: number, maxN: number): void;
  startReelAudio?(durationSec: number): ReelAudioSession | null;
  dispose(): void;
}
export interface VerifiedProof {
  readonly id: string;
  readonly label: string;
  readonly metric: string;
  readonly summary: string;
  readonly url: string;
}
export interface WorkflowBlock {
  readonly title: string;
  readonly items: readonly string[];
}
export interface StackItem {
  readonly category: string;
  readonly tech: string;
  readonly rationale: string;
  readonly rejected?: string;
}
export interface SandboxWordTrigger {
  readonly words: readonly string[];
  readonly message: ChatMessage;
}
