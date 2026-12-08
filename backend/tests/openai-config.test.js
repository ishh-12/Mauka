import { getOpenAI, hasRealOpenAIKey } from '../utils/openai.js';

describe('OpenAI configuration guard', () => {
  const originalKey = process.env.OPENAI_API_KEY;

  afterEach(() => {
    if (originalKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = originalKey;
  });

  test('rejects missing configuration instead of returning mock AI data', () => {
    delete process.env.OPENAI_API_KEY;
    expect(hasRealOpenAIKey()).toBe(false);
    expect(() => getOpenAI()).toThrow(/OPENAI_API_KEY/);
  });

  test('rejects placeholder keys', () => {
    process.env.OPENAI_API_KEY = 'sk-your-openai-key';
    expect(hasRealOpenAIKey()).toBe(false);
  });
});
