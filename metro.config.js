const http = require('node:http');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const placesPort = Number(process.env.PLACES_SERVICE_PORT || 3001);
const metroMiddleware = config.server.enhanceMiddleware;

// Expo Go can only reach Metro. On an isolated network that path is the tunnel,
// so /places is forwarded to the local Places service instead of a separate port.
config.server.enhanceMiddleware = (middleware, server) => {
  const nextMiddleware = metroMiddleware(middleware, server);
  return (req, res, next) => {
    const path = req.url?.split('?')[0] ?? '';
    if (path !== '/places/nearby' && path !== '/places/hours') return nextMiddleware(req, res, next);

    const headers = { ...req.headers, host: `127.0.0.1:${placesPort}` };
    delete headers['accept-encoding'];
    const proxyReq = http.request(
      { hostname: '127.0.0.1', port: placesPort, path: req.url, method: req.method, headers },
      (proxyRes) => {
        res.writeHead(proxyRes.statusCode ?? 502, proxyRes.headers);
        proxyRes.pipe(res);
      },
    );
    proxyReq.on('error', () => {
      if (res.headersSent) {
        res.destroy();
        return;
      }
      res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: { code: 'NETWORK', message: 'Could not reach the Places service.' } }));
    });
    req.pipe(proxyReq);
  };
};

module.exports = config;
