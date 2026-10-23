'use strict';
const { initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore, FieldValue, Timestamp, FieldPath } = require('firebase-admin/firestore');
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { defineString } = require('firebase-functions/params');
const { createService } = require('./service');
const { isLocalDemo } = require('./local-runtime');
initializeApp();
const localDemo = isLocalDemo();
const webApiKey = defineString('HC_FIREBASE_WEB_API_KEY', localDemo ? {default:'demo-key'} : {});
const service = createService({ db: getFirestore(), auth: getAuth(), FieldValue, Timestamp, FieldPath,
  sendReset: async email => {
    const resetEndpoint = localDemo ? `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:sendOobCode` : 'https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode';
    const response = await fetch(`${resetEndpoint}?key=${encodeURIComponent(localDemo ? 'demo-key' : webApiKey.value())}`, { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({requestType:'PASSWORD_RESET',email}) });
    if (!response.ok) throw new Error('Firebase reset-email delivery failed');
  }
});
exports.adminPanel = onCall({region:'us-central1',maxInstances:5,timeoutSeconds:60,enforceAppCheck:!localDemo}, async request => {
  try {
    if (!request.auth) throw new HttpsError('unauthenticated','Sign in first');
    const bearer = request.rawRequest.headers.authorization || '';
    const token = await getAuth().verifyIdToken(bearer.replace(/^Bearer /i,''),true);
    if (token.uid !== request.auth.uid || !token.email_verified) throw new HttpsError('permission-denied','Verified account required');
    return await service.execute(token,request.data);
  } catch (error) {
    if (error instanceof HttpsError) throw error;
    if (String(error.code).startsWith('auth/')) throw new HttpsError('unauthenticated', 'Your session is unavailable or expired. Sign in again.');
    if (['permission-denied','invalid-argument','not-found','failed-precondition','already-exists','resource-exhausted'].includes(error.code)) throw new HttpsError(error.code,error.message);
    console.error('Admin operation failed',{code:error.code || 'internal'});
    throw new HttpsError('internal','Operation failed. Check the audit history before retrying.');
  }
});
