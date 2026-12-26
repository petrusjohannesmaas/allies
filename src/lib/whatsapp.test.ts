import { describe, expect, it } from 'vitest';
import { chatFor, whatsappLink } from './whatsapp';

describe('WhatsApp links', () => {
  it('turns a phone number into a WhatsApp link, or none', () => {
    const numbers = ['082 123 4567', '+27 (0)82 123 4567', '+44 20 7946 0958', '0044 20 7946 0958', '821234567', ''];

    expect(numbers.map(whatsappLink)).toEqual([
      'https://wa.me/27821234567',
      'https://wa.me/27821234567',
      'https://wa.me/442079460958',
      'https://wa.me/442079460958',
      null,
      null,
    ]);
  });

  it('says why a number has no chat', () => {
    const numbers = [null, '821234567', '0821', '082 123 4567 ext 2', '082 123 4567'];

    expect(numbers.map(chatFor)).toEqual([
      { reason: 'No phone number. Add one with its country code.' },
      { reason: 'This number needs a country code. Start it with +, 00 or 0.' },
      { reason: 'This phone number is not valid. Check its digits.' },
      { reason: 'This phone number is not valid. Check its digits.' },
      { url: 'https://wa.me/27821234567' },
    ]);
  });
});
