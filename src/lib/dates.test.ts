import { describe, expect, it } from 'vitest';
import { addMonths, dayOf, formatDate, formatTimeSince, formatMonth, monthOf, today } from './dates';

describe('today', () => {
  it('is the local date, written the way the app stores it', () => {
    expect(today()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(today()).toBe(new Date().toLocaleDateString('en-CA'));
  });
});

describe('formatDate', () => {
  it('writes the day as a person reads it', () => {
    expect(formatDate('2026-10-13')).toBe('13 October 2026');
    expect(formatDate('2026-01-05')).toBe('5 January 2026');
    expect(formatDate('2026-12-31')).toBe('31 December 2026');
  });

  it('keeps a leap day', () => {
    expect(formatDate('2028-02-29')).toBe('29 February 2028');
  });
});

describe('monthOf and formatMonth', () => {
  it('take the year and month off a date and write them back', () => {
    expect(monthOf('2026-10-13')).toBe('2026-10');
    expect(formatMonth('2026-10')).toBe('October 2026');
    expect(formatMonth('2027-01')).toBe('January 2027');
  });
});

describe('addMonths', () => {
  it('keeps the day of the month', () => {
    expect(addMonths('2026-10-16', 3)).toBe('2027-01-16');
    expect(addMonths('2026-10-16', 12)).toBe('2027-10-16');
  });

  it('crosses into the next year', () => {
    expect(addMonths('2026-12-15', 3)).toBe('2027-03-15');
  });

  it('stops at the last day of a shorter month', () => {
    expect(addMonths('2026-10-31', 3)).toBe('2027-01-31');
    expect(addMonths('2027-01-31', 3)).toBe('2027-04-30');
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29');
  });

  it('goes back into the year before', () => {
    expect(addMonths('2027-01-01', -1)).toBe('2026-12-01');
  });
});

describe('formatTimeSince', () => {
  const now = new Date('2026-11-18T12:00:00.000Z');

  it('reads the time since a view', () => {
    expect(formatTimeSince('2026-11-18T11:59:30.000Z', now)).toBe('Just now');
    expect(formatTimeSince('2026-11-18T11:55:00.000Z', now)).toBe('5m ago');
    expect(formatTimeSince('2026-11-18T11:00:01.000Z', now)).toBe('59m ago');
    expect(formatTimeSince('2026-11-18T09:00:00.000Z', now)).toBe('3h ago');
    expect(formatTimeSince('2026-11-16T12:00:00.000Z', now)).toBe('2d ago');
    expect(formatTimeSince('2026-11-11T13:00:00.000Z', now)).toBe('6d ago');
    expect(formatTimeSince('2026-11-08T12:00:00.000Z', now)).toBe('8 November 2026');
    expect(formatTimeSince('2026-11-18T12:05:00.000Z', now)).toBe('Just now');
    expect(formatTimeSince(null, now)).toBe('');
  });
});

describe('dayOf', () => {
  it('gives the local day of a timestamp', () => {
    expect(dayOf('2026-01-12T12:00:00.000Z')).toBe('2026-01-12');
    expect(formatDate(dayOf('2026-01-12T12:00:00.000Z'))).toBe('12 January 2026');
  });
});
