import { env } from 'bun';
import { json } from '@sveltejs/kit';

const STEPFUN_BASE = 'https://api.stepfun.com/v1';

export async function POST({ request }: { request: Request }) {
  const apiKey = request.headers.get('x-api-key') || env.API_KEY || '';
  if (!apiKey) {
    return json({ error: 'Missing API key' }, { status: 401 });
  }

  const incoming = await request.formData();
  const file = incoming.get('file');
  if (!(file instanceof File)) {
    return json({ error: 'file field is required' }, { status: 400 });
  }

  const forward = new FormData();
  forward.append('file', file, file.name);
  forward.append('purpose', 'retrieval-text');

  const resp = await fetch(`${STEPFUN_BASE}/files`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}` },
    body: forward
  });

  const data = await resp.json().catch(() => ({}));
  return json(data, { status: resp.status });
}

export async function GET({ request, url }: { request: Request; url: URL }) {
  const apiKey = request.headers.get('x-api-key') || env.API_KEY || '';
  if (!apiKey) {
    return json({ error: 'Missing API key' }, { status: 401 });
  }

  const fileId = url.searchParams.get('file_id');
  const endpoint = fileId ? `${STEPFUN_BASE}/files/${fileId}` : `${STEPFUN_BASE}/files?purpose=retrieval-text`;

  const resp = await fetch(endpoint, {
    headers: { Authorization: `Bearer ${apiKey}` }
  });
  const data = await resp.json().catch(() => ({}));
  return json(data, { status: resp.status });
}
