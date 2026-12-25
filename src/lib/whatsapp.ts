// South Africa's country code, which a number that starts with 0 is given.
const HOME_COUNTRY = '27';

/**
 * The link that opens a phone number's WhatsApp chat, or null when the number
 * does not say which country it is in, so a stranger's chat is never guessed.
 */
export function whatsappLink(phone: string): string | null {
  let number = phone.trim();
  // "+27 (0)82" writes the national 0, which is not dialled after a country code.
  if (/^(\+|00)/.test(number)) number = number.replace(/\(0\)/, '');
  number = number.replace(/[\s.()-]/g, '');

  let digits: string;
  if (number.startsWith('+')) digits = number.slice(1);
  else if (number.startsWith('00')) digits = number.slice(2);
  else if (number.startsWith('0')) digits = HOME_COUNTRY + number.slice(1);
  else return null;

  return /^\d{8,15}$/.test(digits) ? `https://wa.me/${digits}` : null;
}
