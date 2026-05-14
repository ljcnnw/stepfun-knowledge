import { env } from 'bun';
import { json } from '@sveltejs/kit';

const STEPFUN_BASE = 'https://api.stepfun.com/v1';

export async function POST({ request, params }: { request: Request; params: { id: string } }) {
  const apiKey = request.headers.get('x-api-key') || env.API_KEY || '';
  if (!apiKey) {
    return json({ error: 'Missing API key' }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const fileId = body?.file_id;
  const description = body?.description || '知识库文档';
  if (!fileId || typeof fileId !== 'string') {
    return json({ error: 'file_id is required' }, { status: 400 });
  }

  const resp = await fetch(`${STEPFUN_BASE}/vector_stores/${params.id}/files`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ files: [{ file_id: fileId, description }] })
  });

  const data = await resp.json().catch(() => ({}));
  return json(data, { status: resp.status });
}

export async function GET({ request, params }: { request: Request; params: { id: string } }) {
  const apiKey = request.headers.get('x-api-key') || env.API_KEY || '';
  if (!apiKey) {
    return json({ error: 'Missing API key' }, { status: 401 });
  }

  const resp = await fetch(`${STEPFUN_BASE}/vector_stores/${params.id}/files`, {
    headers: { Authorization: `Bearer ${apiKey}` }
  });
  const data = await resp.json().catch(() => ({}));
  return json(data, { status: resp.status });
}
