import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PROVIDER_ORDER, normalizeProviderOrder } from './aiProviders.ts';

test('normalizeProviderOrder preserves valid custom order and appends missing providers', () => {
  const ordered = normalizeProviderOrder(['grok', 'openai']);
  assert.deepEqual(ordered, ['grok', 'openai', 'gemini', 'anthropic', 'custom']);
});

test('normalizeProviderOrder drops duplicates and unknown ids safely', () => {
  const ordered = normalizeProviderOrder(['anthropic', 'invalid', 'anthropic', 'custom', 42]);
  assert.deepEqual(ordered, ['anthropic', 'custom', 'gemini', 'openai', 'grok']);
});

test('normalizeProviderOrder falls back to DEFAULT_PROVIDER_ORDER on non-array input', () => {
  assert.deepEqual(normalizeProviderOrder(null), DEFAULT_PROVIDER_ORDER);
  assert.deepEqual(normalizeProviderOrder('openai'), DEFAULT_PROVIDER_ORDER);
});
