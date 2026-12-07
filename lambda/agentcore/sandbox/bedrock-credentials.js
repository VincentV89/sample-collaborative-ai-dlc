import { createServer, request } from 'node:http';
import { once } from 'node:events';
import { join } from 'node:path';

const credentialPath = '/credentials';
const credentialHost = 'aidlc-inference-credentials.invalid';
const proxyTarget = `http://${credentialHost}${credentialPath}`;

const startRelay = async ({ listen, target, path = credentialPath }) => {
  const server = createServer((incoming, response) => {
    if (incoming.method !== 'GET' || incoming.url !== path) {
      response.writeHead(404).end();
      return;
    }
    const upstream = request(
      {
        ...target,
        agent: false,
        headers: {
          ...target.headers,
          Authorization: incoming.headers.authorization ?? '',
        },
      },
      (result) => {
        response.writeHead(result.statusCode, {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store',
        });
        result.on('error', () => response.destroy());
        result.pipe(response);
      },
    );
    upstream.on('error', () => {
      if (response.headersSent) response.destroy();
      else if (!response.destroyed) response.writeHead(503).end();
    });
    upstream.setTimeout(5_000, () => upstream.destroy());
    response.on('close', () => upstream.destroy());
    upstream.end();
  });
  // CONNECT and upgrades cannot turn this endpoint into a generic tunnel.
  server.listen(...listen);
  await once(server, 'listening');
  return server;
};

// SRT routes one reserved name through its existing HTTP bridge. The host
// relay only forwards credential reads to this invocation's IAM endpoint.
export const startHostCredentialRelay = async (uri, directory, network) => {
  const endpoint = new URL(uri);
  if (
    endpoint.origin !== `http://127.0.0.1:${endpoint.port}` ||
    endpoint.href !== `${endpoint.origin}${credentialPath}` ||
    !endpoint.port
  ) {
    throw new Error('Invalid inference credential endpoint');
  }
  const socketPath = join(directory, 'iam.sock');
  const server = await startRelay({
    listen: [socketPath],
    target: { hostname: endpoint.hostname, port: endpoint.port, path: credentialPath },
    path: proxyTarget,
  });
  return {
    network: {
      ...network,
      allowedDomains: [...(network?.allowedDomains ?? []), credentialHost],
      mitmProxy: { domains: [credentialHost], socketPath },
    },
    close: () => {
      server.close();
      server.closeAllConnections();
    },
  };
};

// The SDK keeps using its native container provider and sees a loopback URL
// in its own network namespace, even when it ignores HTTP_PROXY.
export const startSandboxCredentialRelay = async (env) => {
  const proxy = new URL(env.HTTP_PROXY);
  const headers = { Host: credentialHost };
  if (proxy.username || proxy.password) {
    const login = `${decodeURIComponent(proxy.username)}:${decodeURIComponent(proxy.password)}`;
    headers['Proxy-Authorization'] = `Basic ${Buffer.from(login).toString('base64')}`;
  }
  const server = await startRelay({
    listen: [0, '127.0.0.1'],
    target: { hostname: proxy.hostname, port: proxy.port, path: proxyTarget, headers },
  });
  env.AWS_CONTAINER_CREDENTIALS_FULL_URI = `http://127.0.0.1:${server.address().port}${credentialPath}`;
  return server;
};
