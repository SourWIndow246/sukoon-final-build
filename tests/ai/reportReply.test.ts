/** @jest-environment node */
// Google Play asks apps that show AI-written text to let people report a reply. Sukoon opens the
// person's email app with the reply filled in; nothing is sent unless they send it themselves, and
// nothing is kept on Sukoon's server.

import { reportReplyUrl } from '../../src/ai/reportReply';

function parse(url: string) {
  const [address, query] = url.slice('mailto:'.length).split('?');
  const params = new URLSearchParams(query);
  return { address: decodeURIComponent(address), subject: params.get('subject'), body: params.get('body') ?? '' };
}

describe('reportReplyUrl', () => {
  it('writes to the contact address with a plain subject', () => {
    const { address, subject } = parse(reportReplyUrl('Kya unko bukhar hai?'));

    expect(address).toBe('lifesigns.comms@gmail.com');
    expect(subject).toBe('Report a Sukoon AI reply');
  });

  it('quotes the reply and asks what was wrong', () => {
    const { body } = parse(reportReplyUrl('Kya unko bukhar hai?'));

    expect(body).toContain('Kya unko bukhar hai?');
    expect(body).toContain('What was wrong with this reply?');
  });

  it('adds the result when the chat has finished', () => {
    const { body } = parse(reportReplyUrl('Take care.', { light: 'yellow', heading: 'See a doctor soon.' }));

    expect(body).toContain('Result: yellow — See a doctor soon.');
  });

  it('keeps a very long reply short enough for an email link', () => {
    const { body } = parse(reportReplyUrl('a'.repeat(5000)));

    expect(body.length).toBeLessThan(2000);
    expect(body).toContain('…');
  });

  it('keeps Hindi text intact', () => {
    const { body } = parse(reportReplyUrl('क्या उन्हें बुखार है?'));

    expect(body).toContain('क्या उन्हें बुखार है?');
  });
});
