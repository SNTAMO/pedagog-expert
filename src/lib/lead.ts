import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

/**
 * Приём заявки: валидация, ловушка, лимит частоты, журнал, доставки.
 *
 * Порядок здесь — часть контракта (knowledge/templates/commercial/lead-form.md):
 * журнал пишется СИНХРОННО и ДО доставок. Переставленные шаги дают самую
 * дорогую поломку — упал вебхук, и заявки нет нигде, хотя человек её отправил.
 */

/** Редакцию текста согласия проставляет сервер, не форма: подписант не подписывает сам себе. */
export const CONSENT_DOC_VERSION = '2026-09-08';

export interface LeadInput {
  name?: string;
  phone?: string;
  message?: string;
  source?: string;
  preset?: string;
  /** Момент отрисовки формы, мс. Сервер сравнит с моментом отправки. */
  formStartedAt?: number;
  ts?: number;
  /** Ловушка: человек этого поля не видит и не заполняет. */
  website?: string;
  consent?: boolean;
  consentMarketing?: boolean;
}

export interface LeadRecord {
  id: string;
  receivedAt: string;
  name: string;
  phone: string;
  message: string;
  source: string;
  preset: string;
  consent: true;
  consentDocVersion: string;
  consentMarketing: boolean;
  /** Заполнено подозрительно быстро. ФЛАГ, а не отказ: автозаполнение у живых людей быстрое. */
  suspicious: boolean;
  deliveries: { telegram: DeliveryStatus; email: DeliveryStatus };
}

export type DeliveryStatus = 'ok' | 'fail' | 'skip';

const PHONE_RE = /^\+?[\d\s()-]{10,20}$/;
/** Ниже этого порога не «быстро печатает», а «не было ни одного осмысленного клика». */
const FAST_FILL_MS = 800;
const RATE_LIMIT_PER_MINUTE = 5;

const buckets = new Map<string, number[]>();

/**
 * Клиентский адрес. Берём КРАЙНИЙ ПРАВЫЙ токен X-Forwarded-For: левые значения
 * пишет сам клиент, и подделываются они одной строкой — бот ставит себе новый
 * левый токен на каждый запрос и обходит лимит бесконечно.
 * TRUSTED_PROXIES (через запятую) — адреса своих прокси, их пропускаем.
 */
export function clientIp(headers: Headers): string {
  const trusted = (process.env.TRUSTED_PROXIES || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const xff = (headers.get('x-forwarded-for') || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  for (let i = xff.length - 1; i >= 0; i -= 1) {
    if (!trusted.includes(xff[i])) return xff[i];
  }
  return headers.get('x-real-ip') || 'unknown';
}

export function rateLimitExceeded(ip: string): boolean {
  const now = Date.now();
  const recent = (buckets.get(ip) || []).filter((t) => t > now - 60_000);
  if (recent.length >= RATE_LIMIT_PER_MINUTE) {
    buckets.set(ip, recent);
    return true;
  }
  recent.push(now);
  buckets.set(ip, recent);
  if (buckets.size > 5000) {
    for (const [key, events] of buckets) {
      if (!events.some((t) => t > now - 60_000)) buckets.delete(key);
    }
  }
  return false;
}

export type Validation =
  | { ok: true; suspicious: boolean }
  | { ok: false; status: 400; errors: Record<string, string> };

export function validate(input: LeadInput): Validation {
  const errors: Record<string, string> = {};

  if (!input.name || input.name.trim().length < 2) {
    errors.name = 'Как к вам обращаться? Минимум две буквы.';
  }
  if (!input.phone || !PHONE_RE.test(input.phone.trim())) {
    errors.phone = 'Проверьте номер телефона — на него мы перезвоним.';
  }
  // Согласие на обработку ПДн — единственное, без чего форма не отправляется.
  // Согласие на рекламу требовать нельзя: тогда оно перестаёт быть добровольным.
  if (input.consent !== true) {
    errors.consent = 'Без согласия на обработку данных мы не сможем вам ответить.';
  }
  if (Object.keys(errors).length) return { ok: false, status: 400, errors };

  const started = Number(input.formStartedAt || input.ts || 0);
  const suspicious = started > 0 && Date.now() - started < FAST_FILL_MS;
  return { ok: true, suspicious };
}

export function honeypotTriggered(input: LeadInput): boolean {
  return typeof input.website === 'string' && input.website.trim() !== '';
}

function logPath(): string {
  const raw = process.env.LEADS_LOG_PATH || 'data/leads/leads.jsonl';
  return path.isAbsolute(raw) ? raw : path.join(process.cwd(), raw);
}

/** Журнал — источник правды. Не записалось — честная ошибка человеку, а не тихое «спасибо». */
export async function appendToJournal(record: LeadRecord): Promise<void> {
  const file = logPath();
  await fs.promises.mkdir(path.dirname(file), { recursive: true });
  await fs.promises.appendFile(file, `${JSON.stringify(record)}\n`, 'utf8');
}

export function buildRecord(input: LeadInput, suspicious: boolean): LeadRecord {
  return {
    id: randomUUID(),
    receivedAt: new Date().toISOString(),
    name: String(input.name || '').trim(),
    phone: String(input.phone || '').trim(),
    message: String(input.message || '').trim(),
    source: String(input.source || 'unknown'),
    preset: String(input.preset || 'default'),
    consent: true,
    consentDocVersion: CONSENT_DOC_VERSION,
    consentMarketing: input.consentMarketing === true,
    suspicious,
    // IP и User-Agent в карточку лида не пишем: их никто не читает, а отвечаешь
    // за них ты. Лимит частоты считается по адресу, но адрес в журнал не едет.
    deliveries: { telegram: 'skip', email: 'skip' },
  };
}

function messageLines(r: LeadRecord): string[] {
  return [
    `Заявка с сайта${r.suspicious ? ' ⚠ заполнена подозрительно быстро' : ''}`,
    `Имя: ${r.name}`,
    `Телефон: ${r.phone}`,
    r.message ? `Сообщение: ${r.message}` : '',
    `Точка захвата: ${r.source}`,
    `Согласие на рекламу: ${r.consentMarketing ? 'да' : 'нет'}`,
    `Номер: ${r.id}`,
  ].filter(Boolean);
}

/**
 * Telegram «лучшей попыткой». TELEGRAM_BASE_URL, а не жёсткий api.telegram.org:
 * с российского сервера туда не достучаться, и адрес прокси должен задаваться
 * окружением, а не правкой кода.
 */
export async function notifyTelegram(r: LeadRecord): Promise<DeliveryStatus> {
  const base = process.env.TELEGRAM_BASE_URL;
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!base || !token || !chatId) return 'skip';
  try {
    const res = await fetch(`${base.replace(/\/$/, '')}/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text: messageLines(r).join('\n') }),
    });
    return res.ok ? 'ok' : 'fail';
  } catch (err) {
    console.error('[lead] telegram не доставлен', err);
    return 'fail';
  }
}

export async function notifyEmail(r: LeadRecord): Promise<DeliveryStatus> {
  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.LEAD_EMAIL_TO;
  const from = process.env.LEAD_EMAIL_FROM;
  if (!apiKey || !to || !from) return 'skip';
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from,
        to,
        subject: `Заявка с сайта — ${r.name}`,
        text: messageLines(r).join('\n'),
      }),
    });
    return res.ok ? 'ok' : 'fail';
  } catch (err) {
    console.error('[lead] письмо не доставлено', err);
    return 'fail';
  }
}

/**
 * Итог доставок — отдельной строкой журнала со ссылкой на id заявки.
 *
 * Почему не правим первую строку: журнал только дописывается. Переписывание
 * файла ради статуса доставки — это шанс потерять уже принятую заявку, а
 * доставка её не стоит. Сводится потом одной группировкой по id: по этим
 * строкам видно, что «заявок нет» на самом деле значило «вебхук отвалился».
 */
export async function appendDeliveryResult(
  id: string,
  deliveries: LeadRecord['deliveries'],
): Promise<void> {
  try {
    const file = logPath();
    await fs.promises.appendFile(
      file,
      `${JSON.stringify({ event: 'deliveries', id, at: new Date().toISOString(), deliveries })}\n`,
      'utf8',
    );
  } catch (err) {
    console.error('[lead] статус доставок не записан', err);
  }
}
