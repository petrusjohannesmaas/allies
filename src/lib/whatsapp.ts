// South Africa's country code, which a number that starts with 0 is given.
const HOME_COUNTRY = '27';

/** A phone number without the spaces and punctuation it is written with. */
function compact(phone: string): string {
  let number = phone.trim();
  // "+27 (0)82" writes the national 0, which is not dialled after a country code.
  if (/^(\+|00)/.test(number)) number = number.replace(/\(0\)/, '');
  return number.replace(/[\s.()-]/g, '');
}

/**
 * The link that opens a phone number's WhatsApp chat, or null when the number
 * does not say which country it is in, so a stranger's chat is never guessed.
 */
export function whatsappLink(phone: string): string | null {
  const number = compact(phone);
  let digits: string;
  if (number.startsWith('+')) digits = number.slice(1);
  else if (number.startsWith('00')) digits = number.slice(2);
  else if (number.startsWith('0')) digits = HOME_COUNTRY + number.slice(1);
  else return null;

  return /^\d{8,15}$/.test(digits) ? `https://wa.me/${digits}` : null;
}

/** The link that opens a phone number's WhatsApp chat, or why there is no chat to open. */
export function chatFor(phone: string | null): { url: string } | { reason: string } {
  if (!phone) return { reason: 'No phone number. Add one with its country code.' };
  const url = whatsappLink(phone);
  if (url !== null) return { url };
  // Both + and 0 (00 included) say which country the number is in, so the fault is elsewhere.
  return /^[+0]/.test(compact(phone))
    ? { reason: 'This phone number is not valid. Check its digits.' }
    : { reason: 'This number needs a country code. Start it with +, 00 or 0.' };
}
