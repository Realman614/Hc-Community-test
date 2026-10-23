'use strict';
const http = require('node:http');
const {readFile} = require('node:fs/promises');
const path = require('node:path');
const root = path.resolve(__dirname,'..');
const local = process.argv.includes('--emulators');
const port = Number(process.env.HC_DEV_PORT || (local ? 8011 : 8001));
const mime = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.ico':'image/x-icon','.webmanifest':'application/manifest+json'};
const demoConfig = {apiKey:'demo-key',authDomain:'demo-hc-admin.firebaseapp.com',projectId:'demo-hc-admin',appId:'demo-hc-web'};
http.createServer(async (req,res) => {
  try {
    if (!['GET','HEAD'].includes(req.method)) {res.writeHead(405).end();return;}
    const pathname = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    const filename = pathname === '/' ? '/index.html' : pathname;
    // This server is a static website server, not a filesystem or credential browser.
    const parts = filename.split('/');
    if (parts.some(p => p.startsWith('.')) || !/^\/[\w./-]+$/.test(filename) || !['.html','.js','.css','.png','.ico','.webmanifest'].includes(path.extname(filename)) || parts.slice(1,-1).length) {res.writeHead(404).end('Not found');return;}
    let data;
    if (local && filename === '/firebase-config.js') data = `export const firebaseConfig = Object.freeze(${JSON.stringify(demoConfig)});`;
    else if (local && filename === '/admin-config.js') data = 'export const adminConfig = Object.freeze({enabled:true,region:"us-central1",recaptchaSiteKey:"",emulator:true});';
    else data = await readFile(path.join(root,filename));
    res.writeHead(200,{'Content-Type':mime[path.extname(filename)],'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch {res.writeHead(404).end('Not found');}
}).listen(port,'127.0.0.1',()=>console.log(`HC-Community ${local ? 'LOCAL DEMO (emulators only)' : 'static site'} server on port ${port}`));
