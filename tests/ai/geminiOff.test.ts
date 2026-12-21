// Google's free Gemini terms do not allow health data, so Gemini is asked only when it is switched on
// on purpose. A key left behind in the server's settings is not enough.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { AI_CONSENT_TITLE, aiConsentBody } from '../../src/ai/aiCopy';
import { RX_CONSENT_BODY, RX_SETTING_HINT } from '../../src/prescriptions/rxCopy';
import { SMART_CHAT_HINT } from '../../src/settings/settingsCopy';
import { geminiKeyInUse } from '../../supabase/functions/_shared/gemini';

describe('geminiKeyInUse', () => {
  it.each([undefined, '', 'off', 'true', 'yes'])('gives no key when GEMINI_ENABLED is %j', (flag) => {
    expect(geminiKeyInUse(flag, 'a-key')).toBe('');
  });

  it('gives the key only when it is "on"', () => {
    expect(geminiKeyInUse('on', 'a-key')).toBe('a-key');
    expect(geminiKeyInUse(' On ', 'a-key')).toBe('a-key');
    expect(geminiKeyInUse('on', undefined)).toBe('');
  });

  it.each(['care-chat', 'read-prescription'])('%s reads the key only through it', (name) => {
    const source = readFileSync(join(__dirname, '../../supabase/functions', name, 'index.ts'), 'utf8');
    expect(source.match(/GEMINI_API_KEY/g)).toHaveLength(1);
    expect(source).toContain("geminiKeyInUse(Deno.env.get('GEMINI_ENABLED'), Deno.env.get('GEMINI_API_KEY'))");
  });
});

it('nothing the person is told, in the app or the privacy policy, names Gemini', () => {
  const policy = readFileSync(join(__dirname, '../../docs/public-site/index.html'), 'utf8');
  for (const text of [AI_CONSENT_TITLE, aiConsentBody(), RX_CONSENT_BODY, RX_SETTING_HINT, SMART_CHAT_HINT, policy]) {
    expect(text).not.toMatch(/gemini/i);
  }
});
