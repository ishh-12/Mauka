/**
 * Lazy OpenAI client factory.
 * Returns the real OpenAI client only when a usable key is configured.
 * Never returns invented AI responses for missing or placeholder keys.
 */
import OpenAI from 'openai';

let _client = null;

export function hasRealOpenAIKey() {
  const key = process.env.OPENAI_API_KEY;
  return Boolean(
    key &&
    key.startsWith('sk-') &&
    !key.toLowerCase().includes('placeholder') &&
    !key.toLowerCase().includes('your-openai-key')
  );
}

export function getOpenAI() {
  if (_client) return _client;

  if (!hasRealOpenAIKey()) {
    throw new Error('OPENAI_API_KEY is missing or invalid. Configure a real OpenAI API key to use AI features.');
  }

  _client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  return _client;
}

export default getOpenAI;
