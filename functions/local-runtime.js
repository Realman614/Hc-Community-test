'use strict';
// App Check bypass is confined to the Firebase emulators in an explicitly demo project.
function isLocalDemo(env = process.env) {
  const project = env.GCLOUD_PROJECT || env.GOOGLE_CLOUD_PROJECT || '';
  const loopback = value => /^(127\.0\.0\.1|localhost):\d{1,5}$/.test(value || '');
  return env.FUNCTIONS_EMULATOR === 'true' && project.startsWith('demo-')
    && loopback(env.FIREBASE_AUTH_EMULATOR_HOST) && loopback(env.FIRESTORE_EMULATOR_HOST);
}
module.exports = {isLocalDemo};
