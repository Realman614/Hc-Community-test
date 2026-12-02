'use strict';
const {createRequire} = require('node:module');
const backend = createRequire(require.resolve('../functions/package.json'));
const {initializeApp} = backend('firebase-admin/app');
const {getAuth} = backend('firebase-admin/auth');
const {getFirestore,FieldValue} = backend('firebase-admin/firestore');
const {ROOT_UID} = require('../functions/policy');
const projectId = 'demo-hc-admin';
if (!/^(127\.0\.0\.1|localhost):\d+$/.test(process.env.FIREBASE_AUTH_EMULATOR_HOST || '') || !/^(127\.0\.0\.1|localhost):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST || '') || (process.env.GCLOUD_PROJECT && process.env.GCLOUD_PROJECT !== projectId)) throw new Error('Seeding is restricted to loopback emulators and demo-hc-admin');
initializeApp({projectId});
async function seed(){
 const auth=getAuth(), db=getFirestore(), batch=db.batch();
 const accounts=[{uid:ROOT_UID,label:'Developer',email:'developer@hc.test'},{uid:'demo-leader',label:'Community Leader',email:'leader@hc.test'},{uid:'demo-moderator',label:'Community Moderator',email:'moderator@hc.test'},{uid:'demo-member',label:'Member',email:'member@hc.test'},{uid:'demo-other',label:'Other Member',email:'other@hc.test'}];
 for(const a of accounts){try{await auth.createUser({uid:a.uid,email:a.email,password:'LocalDemo-2026!',emailVerified:true,displayName:a.label});}catch(e){if(e.code!=='auth/uid-already-exists'&&e.code!=='auth/email-already-exists')throw e;}
  const userRef=db.doc(`users/${a.uid}`);
  // Re-running the seed preserves existing demo moderation/profile work.
  if(!(await userRef.get()).exists){const username=a.email.split('@')[0];batch.set(userRef,{uid:a.uid,email:a.email,username,usernameNormalized:username,realName:a.label,grade:'10',className:'Demo',role:'student',createdAt:FieldValue.serverTimestamp()});batch.set(db.doc(`usernames/${username}`),{uid:a.uid,username,usernameNormalized:username,createdAt:FieldValue.serverTimestamp()});batch.set(db.doc(`users/${a.uid}/memberships/math`),{communityId:'math',role:'member',joinedAt:FieldValue.serverTimestamp()});}
 }
 if(!(await db.doc('posts/demo-post').get()).exists){
  batch.set(db.doc('communityStats/math'),{memberCount:accounts.length,updatedAt:FieldValue.serverTimestamp()});
  batch.set(db.doc('posts/demo-post'),{communityId:'math',channelId:'general',authorId:'demo-member',authorName:'Member',authorUsername:'member',avatar:'M',content:'Local demo discussion. Try pinning, locking, reporting or moderation here.',createdAt:FieldValue.serverTimestamp(),deleted:false});
  batch.set(db.doc('posts/demo-post/replies/demo-reply'),{authorId:'demo-other',authorName:'Other Member',authorUsername:'other',content:'A local demo reply for scoped moderation.',createdAt:FieldValue.serverTimestamp()});
 }
 const leaderRef=db.doc('communities/math/adminRoles/demo-leader');
 const moderatorRef=db.doc('communities/math/moderators/demo-moderator');
 const badgeRef=db.doc('communities/math/moderatorBadges/demo-moderator');
 if(!(await leaderRef.get()).exists) batch.set(leaderRef,{role:'leader',manageModerators:true,assignedBy:ROOT_UID,assignedAt:FieldValue.serverTimestamp()});
 if(!(await moderatorRef.get()).exists) batch.set(moderatorRef,{role:'moderator',assignedBy:ROOT_UID,assignedAt:FieldValue.serverTimestamp()});
 if(!(await badgeRef.get()).exists) batch.set(badgeRef,{role:'moderator'});
 // Remove the old channel-only demo assignment so the test reflects community-wide moderation.
 batch.delete(db.doc('communities/math/channelRoles/general/members/demo-moderator'));
 await batch.commit();console.log('Local demo accounts ready: developer@hc.test, leader@hc.test, moderator@hc.test, member@hc.test. Local-only password: LocalDemo-2026!');
}
seed().catch(e=>{console.error(e.message);process.exitCode=1;});
