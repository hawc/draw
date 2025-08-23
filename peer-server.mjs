import { readFileSync } from 'fs';
import path from 'path';
import { PeerServer } from 'peer';

let privateKey;
let certificate;
let credentials;

const isProd = process.env.NODE_ENV === 'production';

if (isProd) {
  const certs = '/etc/letsencrypt/live/draw.hawc.de/';

  privateKey = readFileSync(path.join(certs, 'privkey.pem')).toString();
  certificate = readFileSync(path.join(certs, 'cert.pem')).toString();

  credentials = {
    key: privateKey,
    cert: certificate,
  };
}

PeerServer({
  port: 9001,
  path: '/peer',
  proxied: true,
  ssl: credentials,
});

console.log('PeerJS running at localhost:9001/peerjs');
