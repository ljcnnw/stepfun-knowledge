import { env } from 'bun';
import { json } from '@sveltejs/kit';

const STEPFUN_BASE = 'https://api.stepfun.com/v1';

export async function GET({ request, params }: { request: Request; params: { id: string } }) {
  const apiKey = request.headers.get('x-api-key') || env.API_KEY || '';
  if (!apiKey) {
    return json({ error: 'Missing API key' }, { status: 401 });
  }

  const resp = await fetch(`${STEPFUN_BASE}/files/${params.id}/content`, {
    headers: { Authorization: `Bearer ${apiKey}` }
  });

  if (!resp.ok) {
    const data = await resp.json().catch(() => ({ error: 'Failed to fetch file content' }));
    return json(data, { status: resp.status });
  }

  return new Response(resp.body, {
    status: resp.status,
    headers: {
      'Content-Type': resp.headers.get('Content-Type') || 'application/octet-stream',
      'Content-Disposition': resp.headers.get('Content-Disposition') || 'attachment'
    }
  });
}
