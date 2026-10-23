'use strict';
const {spawn}=require('node:child_process');const path=require('node:path');
const env={...process.env,GCLOUD_PROJECT:'demo-hc-admin',FIREBASE_AUTH_EMULATOR_HOST:'127.0.0.1:9099',FIRESTORE_EMULATOR_HOST:'127.0.0.1:8080'};
function run(args){return new Promise((resolve,reject)=>{const child=spawn(process.execPath,args,{cwd:path.join(__dirname,'..'),env,stdio:'inherit'});child.on('exit',code=>code===0?resolve():reject(new Error('Local demo startup failed')));child.on('error',reject);});}
run([path.join(__dirname,'seed.cjs')]).then(()=>run([path.join(__dirname,'server.cjs'),'--emulators'])).catch(e=>{console.error(e.message);process.exitCode=1;});
