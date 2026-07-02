export default async function handler(req, res) {
  const supabaseUrl = process.env.SUPABASE_URL;
  const apiKey = process.env.SUPABASE_KEY;

  const path = (req.query.path || []).join('/');
  const search = new URL(req.url, 'http://localhost').search;
  const targetUrl = `${supabaseUrl}/${path}${search}`;

  const headers = { apikey: apiKey, Authorization: `Bearer ${apiKey}` };
  let body = null;

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    headers['Content-Type'] = 'application/json';
    headers['Prefer'] = req.headers['prefer'] || '';
    body = req.body ? JSON.stringify(req.body) : null;
  }

  try {
    const response = await fetch(targetUrl, {
      method: req.method,
      headers,
      body,
    });

    const ct = response.headers.get('content-type') || '';
    if (ct.includes('application/json') || ct.includes('application/geo+json')) {
      return res.status(response.status).json(await response.json());
    }
    const text = await response.text();
    res.status(response.status).setHeader('content-type', ct).send(text);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}
