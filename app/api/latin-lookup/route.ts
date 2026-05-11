import { NextRequest, NextResponse } from 'next/server';

const API_BASE = 'https://latin.71m.us/latin';

function normalizeLookupWord(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/^[^a-zA-Z\u00C0-\u024F\u1E00-\u1EFF]+/, '')
    .replace(/[^a-zA-Z\u00C0-\u024F\u1E00-\u1EFF-]+$/g, '');
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const rawWord = searchParams.get('word') ?? '';
  const word = normalizeLookupWord(rawWord);

  if (!word) {
    return NextResponse.json(
      { error: 'Please provide a Latin word to look up.' },
      { status: 400 }
    );
  }

  try {
    const response = await fetch(`${API_BASE}/${encodeURIComponent(word)}`, {
      headers: {
        Accept: 'application/json',
      },
      next: { revalidate: 60 * 60 * 24 },
    });

    const data = await response.json().catch(() => null);

    if (!response.ok) {
      return NextResponse.json(
        {
          error: data?.error ?? 'Lookup failed.',
          word,
        },
        { status: response.status }
      );
    }

    return NextResponse.json({
      word,
      data,
    });
  } catch {
    return NextResponse.json(
      { error: 'Unable to reach the Latin dictionary service right now.', word },
      { status: 502 }
    );
  }
}
