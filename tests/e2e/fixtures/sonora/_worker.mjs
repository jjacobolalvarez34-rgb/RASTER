// La API de mentira: "falla" hace como si no hubiera internet.
export default {
  fetch: async (req) => new Response('{}', { status: new URL(req.url).searchParams.get('q') === 'falla' ? 502 : 200, headers: { 'content-type': 'application/json' } }),
};
