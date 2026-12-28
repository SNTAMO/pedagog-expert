'use client';

import { useEffect, useRef } from 'react';

const digits = (s: string) => s.replace(/\D/g, '');

function format(number: string) {
  let value = '+7';
  if (number) value += ' (' + number.slice(0, 3);
  if (number.length >= 3) value += ')';
  if (number.length > 3) value += ' ' + number.slice(3, 6);
  if (number.length > 6) value += '-' + number.slice(6, 8);
  if (number.length > 8) value += '-' + number.slice(8, 10);
  return value;
}

function wholeNumber(text: string) {
  const raw = digits(text);
  if (!raw || (text.trimStart().startsWith('+') && !raw.startsWith('7'))) return '';
  // Wait one digit to distinguish a typed 800 number from the domestic prefix 8.
  if (raw === '8') return '8';
  // Don't turn an incomplete 8 9xx or 8 800 paste into a complete national number.
  const trunk = raw.startsWith('8') && (
    raw.startsWith('89') || raw.startsWith('8800') ||
    raw.length === 11 || /^\s*8[\s(-]/.test(text) ||
    (raw.length < 10 && !raw.startsWith('80'))
  );
  const number = raw.startsWith('7') || trunk ? raw.slice(1) : raw;
  return number.length > 10 ? '' : format(number);
}

type Selection = { value: string; start: number; end: number };

function update(field: HTMLInputElement, before: Selection | undefined, type: string) {
  const raw = field.value;
  // Whole-field replacements include browser autofill, paste and native form controls.
  if (!before || !before.value.startsWith('+7') || !raw ||
      (before.start === 0 && before.end === before.value.length) ||
      type === 'insertReplacementText' || type.startsWith('history')) {
    field.value = wholeNumber(raw);
    return;
  }

  const { value, start, end } = before;
  const number = digits(value.slice(2));
  const offset = (index: number) => digits(value.slice(2, index)).length;
  let left = offset(start);
  let right = offset(end);
  const deleting = type.startsWith('delete');
  const inserted = deleting ? '' : raw.slice(start, raw.length - (value.length - end));
  const added = digits(inserted);

  if (deleting && !number) {
    field.value = '';
    return;
  }
  if (deleting && start === end) {
    // Backspace/Delete remove a digit, even when the adjacent character is punctuation.
    if (type.endsWith('Backward')) left = Math.max(0, left - 1);
    else right = Math.min(number.length, right + 1);
  }
  if (!left && right === number.length && added.length >= 10) {
    field.value = wholeNumber(inserted);
    return;
  }
  const next = number.slice(0, left) + added + number.slice(right);
  if (next.length > 10 || (!deleting && !added)) {
    field.value = value;
    field.setSelectionRange(start, end);
    return;
  }
  field.value = format(next);
  const position = format(next.slice(0, left + added.length)).length;
  field.setSelectionRange(position, position);
}

// Keep the field uncontrolled so native form.reset() and dialog remounts clear it.
export function usePhoneMask() {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const field = ref.current;
    if (!field) return;
    let before: Selection | undefined;
    const remember = () => {
      before = { value: field.value, start: field.selectionStart ?? 0, end: field.selectionEnd ?? 0 };
    };
    const apply = (event: Event) => {
      const input = event as InputEvent;
      if (!input.isComposing) update(field, before, input.inputType || '');
      before = undefined;
    };
    if (field.value) field.value = wholeNumber(field.value);
    field.addEventListener('beforeinput', remember);
    field.addEventListener('input', apply);
    return () => {
      field.removeEventListener('beforeinput', remember);
      field.removeEventListener('input', apply);
    };
  }, []);
  return ref;
}
