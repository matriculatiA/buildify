import { google } from 'googleapis';
import { readFileSync, writeFileSync } from 'fs';
import { createServer } from 'http';

const OAUTH_PATH = new URL('./oauth-credentials.json', import.meta.url);
const TOKEN_PATH = new URL('./oauth-token.json', import.meta.url);

const { client_id, client_secret, redirect_uris } = JSON.parse(readFileSync(OAUTH_PATH)).installed;

const oauth2Client = new google.auth.OAuth2(client_id, client_secret, 'http://localhost:3333');

const SCOPES = [
  'https://www.googleapis.com/auth/webmasters.readonly',
  'https://www.googleapis.com/auth/analytics.readonly',
];

const authUrl = oauth2Client.generateAuthUrl({ access_type: 'offline', scope: SCOPES, prompt: 'consent' });

console.log('\nОтваря браузър за логване...');
console.log('Ако не се отвори автоматично, отиди на:\n');
console.log(authUrl);
console.log('\nЧакам...');

// Try to open browser
import('child_process').then(({ exec }) => exec(`start "" "${authUrl}"`));

// Local server to catch the callback
const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost:3333');
  const code = url.searchParams.get('code');
  if (!code) { res.end('No code'); return; }

  res.end('<h2>Успешно! Можеш да затвориш този прозорец.</h2>');
  server.close();

  const { tokens } = await oauth2Client.getToken(code);
  writeFileSync(TOKEN_PATH, JSON.stringify(tokens, null, 2));
  console.log('\nToken записан в oauth-token.json');
  console.log('Вече можеш да пускаш: node seo-check.mjs');
  process.exit(0);
}).listen(3333);
