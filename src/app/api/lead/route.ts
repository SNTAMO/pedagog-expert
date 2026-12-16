import { NextResponse } from 'next/server';

// The approved local prototype does not collect or deliver personal data.
export const dynamic = 'force-dynamic';

export function POST() {
  return NextResponse.json({ ok: false, error: 'В предварительном просмотре заявки не принимаются.' }, { status: 503 });
}

export function GET() {
  return NextResponse.json({ ok: false, error: 'Приём заявок пока не подключён.' }, { status: 503 });
}
