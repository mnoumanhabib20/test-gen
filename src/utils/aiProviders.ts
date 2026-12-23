import type { AiProviderId } from '../types';

export interface AiProviderMeta {
  id: AiProviderId;
  label: string;
  envVar: string;
  hint: string;
}

export const AI_PROVIDER_META: Record<AiProviderId, AiProviderMeta> = {
  gemini: {
    id: 'gemini',
    label: 'Google Gemini',
    envVar: 'GEMINI_API_KEY',
    hint: 'Best for PDFs, textbook photos, and Urdu papers',
  },
  openai: {
    id: 'openai',
    label: 'OpenAI',
    envVar: 'OPENAI_API_KEY',
    hint: 'Uses gpt-4o-mini by default (override via OPENAI_MODEL)',
  },
  anthropic: {
    id: 'anthropic',
    label: 'Anthropic (Claude)',
    envVar: 'ANTHROPIC_API_KEY',
    hint: 'Uses claude-3-5-sonnet-latest by default (ANTHROPIC_MODEL)',
  },
  grok: {
    id: 'grok',
    label: 'Grok (xAI)',
    envVar: 'XAI_API_KEY',
    hint: 'Uses grok-2-latest by default (override via XAI_MODEL)',
  },
  custom: {
    id: 'custom',
    label: 'Custom (OpenAI-Compatible)',
    envVar: 'CUSTOM_AI_API_KEY',
    hint: 'Set CUSTOM_AI_BASE_URL & CUSTOM_AI_MODEL for OpenRouter, Groq, etc.',
  },
};

export const DEFAULT_PROVIDER_ORDER: AiProviderId[] = [
  'gemini',
  'openai',
  'anthropic',
  'grok',
  'custom',
];

const PROVIDER_ORDER_STORAGE_KEY = 'clarity_test_provider_order_v1';
const VALID_IDS = new Set<AiProviderId>(DEFAULT_PROVIDER_ORDER);

export function normalizeProviderOrder(input: unknown): AiProviderId[] {
  const result: AiProviderId[] = [];
  if (Array.isArray(input)) {
    for (const raw of input) {
      const id = String(raw) as AiProviderId;
      if (VALID_IDS.has(id) && !result.includes(id)) {
        result.push(id);
      }
    }
  }
  for (const fallback of DEFAULT_PROVIDER_ORDER) {
    if (!result.includes(fallback)) {
      result.push(fallback);
    }
  }
  return result;
}

/**
 * Persists only the preferred provider fallback ordering (no API keys or secrets).
 */
export function loadProviderOrder(): AiProviderId[] {
  try {
    const raw = window.localStorage.getItem(PROVIDER_ORDER_STORAGE_KEY);
    if (!raw) return [...DEFAULT_PROVIDER_ORDER];
    return normalizeProviderOrder(JSON.parse(raw));
  } catch {
    return [...DEFAULT_PROVIDER_ORDER];
  }
}

export function saveProviderOrder(order: AiProviderId[]): AiProviderId[] {
  const normalized = normalizeProviderOrder(order);
  try {
    window.localStorage.setItem(PROVIDER_ORDER_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // ignore storage quota failures
  }
  return normalized;
}
