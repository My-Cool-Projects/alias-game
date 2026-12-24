import { isOriginAllowed } from './redis-io.adapter.js';

describe('isOriginAllowed', () => {
  const allowed = ['http://localhost:5173'];

  it('allows a configured origin', () => {
    expect(isOriginAllowed('http://localhost:5173', allowed)).toBe(true);
  });

  it('rejects a foreign origin', () => {
    expect(isOriginAllowed('https://evil.example.com', allowed)).toBe(false);
  });

  it('rejects every browser origin when none is configured', () => {
    expect(isOriginAllowed('http://localhost:5173', [])).toBe(false);
  });

  it('allows clients that send no Origin', () => {
    expect(isOriginAllowed(undefined, allowed)).toBe(true);
  });
});
