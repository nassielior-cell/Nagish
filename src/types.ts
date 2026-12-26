// SPDX-License-Identifier: MPL-2.0
export type Language = 'en' | 'he';
export interface Statement {
  organization: string;
  target: string;
  status: 'not-assessed' | 'partial' | 'assessed';
  evidence: string;
  measures: string[];
  limitations: string[];
  environments: string[];
  contact: { name: string; email: string; phone: string };
  physical: string[];
  updated: string;
}
export interface Config {
  siteId: string;
  language: Language | 'auto';
  defaultLanguage: Language;
  statementUrl?: string;
  placement: 'left' | 'right';
  offset: number;
  theme: { accent: string };
  statements: Partial<Record<Language, Statement>>;
}
export const flags = [
  'readable',
  'contrast',
  'grayscale',
  'links',
  'headings',
  'focus',
  'motion',
  'spacing',
  'cursor',
  'sepia',
  'invert',
  'blackYellow',
  'blackCursor',
] as const;
export type Flag = (typeof flags)[number];
export interface Preferences extends Record<Flag, boolean> {
  textSize: number;
}
export interface Instance {
  ready?: Promise<void>;
  open: () => void;
  close: () => void;
  destroy: () => void;
}
export interface LoaderAPI extends Instance {
  init: () => Promise<void>;
  refresh: () => Promise<void>;
  ready: Promise<void>;
  status: 'idle' | 'loading' | 'ready' | 'failed';
}
declare global {
  interface Window {
    AccessibilityWidget?: LoaderAPI;
    __AW_RUNTIME__?: {
      mount: (
        raw: unknown,
        assets: string,
        nonce: string,
        options?: { preview?: boolean },
      ) => Instance;
    };
  }
}
