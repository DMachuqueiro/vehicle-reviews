const { createProxyMiddleware } = require('http-proxy-middleware');

module.exports = function setupProxy(app) {
  // /users is both a React page and a JSON endpoint.
  const isApiRequest = (path, req) =>
    /^\/(users|carros)(\/|$)/.test(path) &&
    !req.headers.accept?.includes('text/html');

  app.use(createProxyMiddleware(isApiRequest, {
    target: 'http://localhost:3000',
    changeOrigin: true,
  }));
};
