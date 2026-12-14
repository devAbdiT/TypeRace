export const EMOTE_CODES = [
  'gg',
  'fast',
  'fire',
  'wow',
  'lol',
  'ouch',
  'clap',
  'rematch',
] as const;

export type EmoteCode = (typeof EMOTE_CODES)[number];

export interface EmoteDef {
  code: EmoteCode;
  emoji: string;
  label: string;
}

export const EMOTES: Record<EmoteCode, EmoteDef> = {
  gg: { code: 'gg', emoji: '🤝', label: 'GG' },
  fast: { code: 'fast', emoji: '⚡', label: 'Fast!' },
  fire: { code: 'fire', emoji: '🔥', label: 'Fire' },
  wow: { code: 'wow', emoji: '😮', label: 'Wow' },
  lol: { code: 'lol', emoji: '😂', label: 'LOL' },
  ouch: { code: 'ouch', emoji: '😬', label: 'Ouch' },
  clap: { code: 'clap', emoji: '👏', label: 'Clap' },
  rematch: { code: 'rematch', emoji: '🔄', label: 'Rematch?' },
};

export function isAllowedEmote(code: string): code is EmoteCode {
  return Object.prototype.hasOwnProperty.call(EMOTES, code);
}
