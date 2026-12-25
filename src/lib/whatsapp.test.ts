import { describe, expect, it } from 'vitest';
import { whatsappLink } from './whatsapp';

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
});
