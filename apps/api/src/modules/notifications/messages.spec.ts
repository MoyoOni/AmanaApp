import { ORDER_MESSAGES, type MessageText } from './messages';

describe('SMS texts', () => {
  const texts: [string, MessageText][] = Object.entries(ORDER_MESSAGES).map(([event, text]) => [event, text('AM-1234567')]);

  // Other characters make Termii split the text after 70 characters instead of 160
  it.each(texts.filter(([, { isSms }]) => isSms))('should fit %s in one SMS', (_event, { title, body }) => {
    const sms = `Amana: ${title}. ${body}`;
    expect(sms).toMatch(/^[A-Za-z0-9 .,:-]+$/);
    expect(sms.length).toBeLessThanOrEqual(160);
  });
});
