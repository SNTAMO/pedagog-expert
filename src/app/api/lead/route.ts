import { NextResponse } from 'next/server';

// The approved local prototype does not collect or deliver personal data.
export const dynamic = 'force-dynamic';

export function POST() {
  return NextResponse.json({ ok: false, error: 'Не удалось отправить заявку. Свяжитесь с академией по телефону или почте.' }, { status: 503 });
}

export function GET() {
  return NextResponse.json({ ok: false, error: 'Сервис недоступен.' }, { status: 503 });
}
