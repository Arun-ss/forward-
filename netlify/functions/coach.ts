// Server side only: the API key lives in Netlify environment variables, never in the app.
export default async (req: Request) => {
  const key = process.env.ANTHROPIC_API_KEY;
  if (req.method !== 'POST' || !key) return new Response('Unavailable', { status: 503 });
  try {
    const { q, image } = (await req.json()) as { q?: string; image?: string };
    if (image && (!image.startsWith('data:image/jpeg;base64,') || image.length > 200000)) return new Response('Bad image', { status: 400 });
    const content = image ? [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: image.split(',')[1] } }, { type: 'text', text: 'Name the foods in this photo in under 25 words. No calories, ratings or diet advice. If there is no food, say so.' }] : String(q).slice(0, 300);
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: 'claude-haiku-5-5', max_tokens: 300, system: 'You are a kind fitness companion for beginners. Reply in under 60 words, without guilt. No diets, calorie targets or medical claims. For pain or illness, tell them to stop and see a doctor.', messages: [{ role: 'user', content }] }),
    });
    const data: any = await r.json();
    const text = data.content?.find((c: any) => c.type === 'text')?.text;
    return text ? Response.json({ text }) : new Response('No reply', { status: 502 });
  } catch { return new Response('Bad request', { status: 400 }); }
};
