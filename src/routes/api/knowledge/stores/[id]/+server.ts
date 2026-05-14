import { env } from 'bun';
import { json } from '@sveltejs/kit';

const STEPFUN_BASE = 'https://api.stepfun.com/v1';

export async function GET({ request, params }: { request: Request; params: { id: string } }) {
  const apiKey = request.headers.get('x-api-key') || env.API_KEY || '';
  if (!apiKey) {
    return json({ error: 'Missing API key' }, { status: 401 });
  }

  const resp = await fetch(`${STEPFUN_BASE}/vector_stores/${params.id}`, {
    headers: { Authorization: `Bearer ${apiKey}` }
  });
  const data = await resp.json().catch(() => ({}));
  return json(data, { status: resp.status });
}

export async function DELETE({ request, params }: { request: Request; params: { id: string } }) {
  const apiKey = request.headers.get('x-api-key') || env.API_KEY || '';
  if (!apiKey) {
    return json({ error: 'Missing API key' }, { status: 401 });
  }

  const resp = await fetch(`${STEPFUN_BASE}/vector_stores/${params.id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${apiKey}` }
  });
  const data = await resp.json().catch(() => ({}));
  return json(data, { status: resp.status });
}
