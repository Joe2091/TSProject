import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config/config.ts';

describe('loadConfig', () => {
  it('uses safe defaults when nothing is set', () => {
    expect(loadConfig({})).toEqual({
      HOST: '127.0.0.1',
      PORT: 3000,
      LOG_LEVEL: 'info',
      LOG_PRETTY: false,
      DOCS_ENABLED: false,
      RATE_LIMIT_MAX: 100,
    });
  });

  it('converts text to numbers and booleans', () => {
    expect(loadConfig({ PORT: '8080', DOCS_ENABLED: 'true' })).toMatchObject({
      PORT: 8080,
      DOCS_ENABLED: true,
    });
  });

  it('treats an empty value as not set', () => {
    const config = loadConfig({ PORT: '', TRUST_PROXY: ' ' });
    expect(config.PORT).toBe(3000);
    expect(config.TRUST_PROXY).toBeUndefined();
  });

  it('names every invalid setting', () => {
    expect(() => loadConfig({ PORT: 'abc', LOG_LEVEL: 'loud' })).toThrow(
      /PORT[\s\S]*LOG_LEVEL|LOG_LEVEL[\s\S]*PORT/,
    );
  });
});
