// Public configuration only. Leave disabled until backend/rules/App Check rollout is approved.
export const adminConfig = Object.freeze({
    enabled: false,
    region: 'us-central1',
    recaptchaSiteKey: '',
    // Local emulators require an explicit loopback page; never use production credentials there.
    emulator: false
});
