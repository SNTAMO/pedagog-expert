import { isIP } from 'node:net';
import { NextRequest, NextResponse } from 'next/server';
import { clientIp, honeypotTriggered, validate, type LeadInput } from '@/lib/lead';

export const dynamic = 'force-dynamic';

const SNTA_LEAD_URL = 'https://www.snta.ru/ajax/form-call-me-please-handler.php';
const UTM_FIELDS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'] as const;

function value(data: Record<string, unknown>, key: string, limit = 500): string {
  const raw = data[key];
  return typeof raw === 'string' ? raw.trim().slice(0, limit) : '';
}

export async function POST(request: NextRequest) {
  let data: Record<string, unknown>;
  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('Invalid body');
    data = body as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: 'Некорректная заявка.' }, { status: 400 });
  }

  const input: LeadInput = {
    name: value(data, 'name', 80) || 'Посетитель',
    phone: value(data, 'phone', 24),
    message: value(data, 'message', 2000),
    source: value(data, 'source', 120),
    preset: value(data, 'preset', 60),
    website: value(data, 'website', 200),
    consent: data.consent === true,
    consentMarketing: data.consentMarketing === true,
  };
  const validation = validate(input);
  if (!validation.ok) {
    return NextResponse.json({ ok: false, errors: validation.errors }, { status: 400 });
  }
  if (honeypotTriggered(input)) {
    return NextResponse.json({ ok: false, error: 'Не удалось отправить заявку.' }, { status: 400 });
  }

  let from: URL;
  try {
    from = new URL(value(data, 'from', 2048));
    if (from.protocol !== 'https:' || !['pedagog-expert.ru', 'www.pedagog-expert.ru'].includes(from.hostname)) {
      throw new Error('Unexpected source');
    }
    from.hash = '';
  } catch {
    return NextResponse.json({ ok: false, error: 'Не удалось определить страницу заявки.' }, { status: 400 });
  }

  const ip = clientIp(request.headers);
  if (!isIP(ip)) {
    console.error('[lead] Client IP is missing');
    return NextResponse.json({ ok: false, error: 'Не удалось отправить заявку. Попробуйте ещё раз позже.' }, { status: 503 });
  }

  const form = new URLSearchParams();
  form.set('name', input.name || 'Посетитель');
  form.set('phone', input.phone || '');
  form.set('email', value(data, 'email', 200));
  form.set('from', from.toString());
  form.set('CLIENT_IP', ip);
  form.set('PRIVACY_ACCEPTED', 'Y');
  if (input.consentMarketing) form.set('agree2', 'Y');

  const label = [input.source, input.preset].filter(Boolean).join(' / ');
  form.set('QUESTION', [input.message || 'Заявка на консультацию', label && `Форма: ${label}`].filter(Boolean).join('\n'));
  for (const field of UTM_FIELDS) {
    form.set(field, value(data, field, 500) || from.searchParams.get(field) || '');
  }
  form.set('ysclid', value(data, 'ysclid', 500) || from.searchParams.get('ysclid') || '');
  form.set('roistat_visit', value(data, 'roistat_visit', 200) || request.cookies.get('roistat_visit')?.value || '');
  form.set('roistat_source', value(data, 'roistat_source', 500) || request.cookies.get('roistat_source')?.value || '');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(SNTA_LEAD_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
      body: form.toString(),
      cache: 'no-store',
      signal: controller.signal,
    });
    const result: unknown = await response.json().catch(() => null);
    if (!response.ok || !result || typeof result !== 'object' || !('status' in result)) {
      throw new Error('Unexpected SNTA response');
    }
    if (result.status !== true) {
      const message = 'msg' in result && typeof result.msg === 'string' ? result.msg : 'Заявку не приняли.';
      return NextResponse.json({ ok: false, error: message }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[lead] SNTA request failed', error);
    return NextResponse.json({ ok: false, error: 'Не удалось отправить заявку. Попробуйте ещё раз позже.' }, { status: 502 });
  } finally {
    clearTimeout(timer);
  }
}

export function GET() {
  return NextResponse.json({ ok: false, error: 'Сервис недоступен.' }, { status: 503 });
}
