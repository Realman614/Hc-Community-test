'use strict';
const {spawn} = require('node:child_process');
const {createRequire} = require('node:module');
const path = require('node:path');
const backend = createRequire(require.resolve('../functions/package.json'));
const check = process.argv.includes('--test');
const cli = backend.resolve('firebase-tools/lib/bin/firebase.js');
const command = check ? 'node --test test/*.integration.cjs' : 'node ../dev/start.cjs';
const child = spawn(process.execPath,[cli,'emulators:exec','--project','demo-hc-admin','--config','../firebase.emulator.json','--only','auth,firestore,functions',command],{
 cwd:path.join(__dirname,'../functions'),stdio:'inherit',env:{...process.env,HC_FIREBASE_WEB_API_KEY:'demo-key',GCLOUD_PROJECT:'demo-hc-admin'}
});
for (const signal of ['SIGINT','SIGTERM']) process.on(signal,()=>child.kill(signal));
child.on('exit',code=>{process.exitCode=code || 0;});
child.on('error',error=>{console.error(error.message);process.exitCode=1;});
