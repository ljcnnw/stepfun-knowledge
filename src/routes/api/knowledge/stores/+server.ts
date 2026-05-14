import { env } from 'bun';
import { json } from '@sveltejs/kit';

const STEPFUN_BASE = 'https://api.stepfun.com/v1';

export async function POST({ request }: { request: Request }) {
  const apiKey = request.headers.get('x-api-key') || env.API_KEY || '';
  if (!apiKey) {
    return json({ error: 'Missing API key' }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const name = body?.name;
  if (!name || typeof name !== 'string') {
    return json({ error: 'name is required' }, { status: 400 });
  }

  const resp = await fetch(`${STEPFUN_BASE}/vector_stores`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ name, type: 'text' })
  });

  const data = await resp.json().catch(() => ({}));
  return json(data, { status: resp.status });
}

export async function GET({ request }: { request: Request }) {
  const apiKey = request.headers.get('x-api-key') || env.API_KEY || '';
  if (!apiKey) {
    return json({ error: 'Missing API key' }, { status: 401 });
  }

  const resp = await fetch(`${STEPFUN_BASE}/vector_stores`, {
    headers: { Authorization: `Bearer ${apiKey}` }
  });
  const data = await resp.json().catch(() => ({}));
  return json(data, { status: resp.status });
}
