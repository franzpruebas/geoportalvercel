export default async function handler(req, res) {
  const supabaseUrl = process.env.SUPABASE_URL;
  const apiKey = process.env.SUPABASE_KEY;

  const { table, ...params } = req.query;
  if (!table) return res.status(400).json({ error: 'table param required' });

  const qs = new URLSearchParams(params).toString();
  const targetUrl = `${supabaseUrl}/rest/v1/${table}${qs ? '?' + qs : ''}`;

  const headers = { apikey: apiKey, Authorization: `Bearer ${apiKey}` };
  let body = null;

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    headers['Content-Type'] = 'application/json';
    headers['Prefer'] = req.headers['prefer'] || '';
    body = req.body ? JSON.stringify(req.body) : null;
  }

  try {
    const response = await fetch(targetUrl, { method: req.method, headers, body });
    const ct = response.headers.get('content-type') || '';
    if (ct.includes('json')) return res.status(response.status).json(await response.json());
    return res.status(response.status).send(await response.text());
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}
