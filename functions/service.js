'use strict';
const P = require('./policy');
const builtins = require('./builtins.json');
const { createHash } = require('node:crypto');
const READS = new Set(['context','directory','details','history','roles','reports','posts']);
const AUTH_ACTIONS = new Set(['suspend','restore','revokeSessions','passwordReset']);
const MUTATIONS = new Set(['setRole','revokeRole','updateProfile','mute','unmute','ban','unban','removeMember','deletePost','deleteReply','pinPost','lockPost','updateCommunity','saveChannel','resolveReport','submitReport',...AUTH_ACTIONS]);
function directoryMatchRank(entry, query, includeEmail) {
  if (!query) return 0;
  const q = query.trim().toLowerCase();
  const fields = [
    [String(entry.username || '').toLowerCase(),0],
    [includeEmail ? String(entry.email || '').toLowerCase() : '',1],
    [String(entry.displayName || '').toLowerCase(),2],
    [String(entry.uid || '').toLowerCase(),3]
  ];
  let best = Infinity;
  for (const [value,fieldRank] of fields) {
    if (!value) continue;
    if (value === q) best = Math.min(best,fieldRank);
    else if (value.startsWith(q)) best = Math.min(best,10+fieldRank);
    else if (value.includes(q)) best = Math.min(best,20+fieldRank);
  }
  return best;
}
function createService({ db, auth, FieldValue: F, Timestamp: T, FieldPath, sendReset }) {
  const ref = path => db.doc(path);
  const stamp = () => F.serverTimestamp();
  const millis = value => value?.toMillis?.() || 0;
  const plain = doc => doc.exists ? { id:doc.id, ...doc.data() } : null;
  const globalPath = uid => `globalRoles/${uid}`;
  const leaderPath = (uid,s) => `communities/${s.communityId}/adminRoles/${uid}`;
  const modPath = (uid,s) => `communities/${s.communityId}/moderators/${uid}`;
  const publicModPath = (uid,s) => `communities/${s.communityId}/moderatorBadges/${uid}`;
  async function roles(tx,uid,s) {
    const global = await tx.get(ref(globalPath(uid)));
    const leader = s.type !== 'global' ? await tx.get(ref(leaderPath(uid,s))) : null;
    const mod = s.type !== 'global' ? await tx.get(ref(modPath(uid,s))) : null;
    const membership = s.type !== 'global' ? await tx.get(ref(`users/${uid}/memberships/${s.communityId}`)) : null;
    const restriction = s.type !== 'global' ? await tx.get(ref(`communities/${s.communityId}/restrictions/${uid}`)) : null;
    const eligible = membership?.exists === true && restriction?.data()?.banned !== true;
    return { uid, member:eligible, developer:uid === P.ROOT_UID || global.data()?.role === 'developer', leader:eligible && leader?.data()?.role === 'leader', manageModerators:leader?.data()?.manageModerators === true, moderator:eligible && mod?.data()?.role === 'moderator' };
  }
  async function checkScope(tx,s) {
    if (s.type === 'global') return null;
    const doc = await tx.get(ref(`communities/${s.communityId}`));
    P.check(doc.exists || builtins[s.communityId], 'Community not found','not-found');
    const community = doc.data() || {};
    if (s.type === 'channel') P.check((community.channels || (builtins[s.communityId] || []).map(id => ({id}))).some(c => c.id === s.channelId),'Channel not found','not-found');
    return community;
  }
  async function principal(tx,token,s) {
    P.check(token?.uid && token.email_verified === true,'Verified account required');
    const status = (await tx.get(ref(`accountStatus/${P.id(token.uid)}`))).data() || {};
    P.check(!status.suspended && (!status.revokedAfter || Number(token.auth_time)*1000 > millis(status.revokedAfter)), 'Account suspended or session revoked');
    return roles(tx,token.uid,s);
  }
  function restrictionPath(uid,s) {
    if (s.type === 'global') return `accountStatus/${uid}`;
    if (s.type === 'community') return `communities/${s.communityId}/restrictions/${uid}`;
    return `communities/${s.communityId}/channelRoles/${s.channelId}/restrictions/${uid}`;
  }
  async function member(tx,uid,s) {
    if (s.type === 'global') return;
    const membership = await tx.get(ref(`users/${uid}/memberships/${s.communityId}`));
    P.check(membership.exists,'Target is not a member of this community','not-found');
  }
  async function read(tx,actor,action,s,data) {
    if (action === 'context') {
      return { ...actor, scope:s, actions:[...READS,...MUTATIONS].filter(a => { try { P.authorize(actor,a,s); return true; } catch { return false; } }) };
    }
    if (action === 'directory') {
      if (s.type === 'global') return {authDirectory:true};
      const query = typeof data.query === 'string' ? data.query.trim().toLowerCase().slice(0,100) : '';
      P.check(!data.cursor || (typeof data.cursor === 'string' && data.cursor.length <= 512),'Invalid directory cursor','invalid-argument');
      let cursorPath = data.cursor || null;
      if (cursorPath) {
        const parts = cursorPath.split('/');
        P.check(parts.length === 4 && parts[0] === 'users' && parts[2] === 'memberships' && parts[3] === s.communityId,'Invalid directory cursor','invalid-argument');
        P.id(parts[1]);
      }
      const maxPages = query ? 10 : 1;
      let nextCursor = null, scannedPages = 0;
      const matches = [];
      for (let i = 0; i < maxPages; i++) {
        let q = db.collectionGroup('memberships')
          .where('communityId','==',s.communityId)
          .orderBy(FieldPath.documentId())
          .limit(50);
        if (cursorPath) {
          const cursorSnapshot = await tx.get(ref(cursorPath));
          P.check(cursorSnapshot.exists,'Directory cursor expired; search again','invalid-argument');
          q = q.startAfter(cursorSnapshot);
        }
        const page = await tx.get(q);
        scannedPages++;
        const profileDocs = await Promise.all(page.docs.map(membership => {
          const uid = membership.ref.parent.parent.id;
          return tx.get(ref(`users/${uid}`));
        }));
        for (let index = 0; index < page.docs.length; index++) {
          const profileDoc = profileDocs[index];
          if (!profileDoc.exists) continue;
          const uid = page.docs[index].ref.parent.parent.id;
          const profile = profileDoc.data();
          const entry = {uid,username:profile.username || '',displayName:profile.realName || '',...(actor.developer ? {email:profile.email || ''} : {})};
          const rank = directoryMatchRank(entry,query,actor.developer);
          if (rank !== Infinity) matches.push({entry,rank});
        }
        cursorPath = page.docs.at(-1)?.ref.path || null;
        nextCursor = page.size === 50 ? cursorPath : null;
        if (page.size < 50 || matches.length >= 50) break;
      }
      matches.sort((a,b) => a.rank-b.rank || a.entry.username.localeCompare(b.entry.username));
      return {
        users:matches.slice(0,50).map(x=>x.entry),
        nextCursor,
        searchNote:query
          ? `Matched usernames${actor.developer ? ' and email addresses' : ''} across up to ${scannedPages*50} members of this community. Private email addresses are hidden from community staff.`
          : 'Showing the first page of community members.'
      };
    }
    if (action === 'details') {
      const uid = P.id(data.target);
      if (s.type !== 'global') {
        const membership = await tx.get(ref(`users/${uid}/memberships/${s.communityId}`));
        const restriction = await tx.get(ref(restrictionPath(uid,s)));
        P.check(membership.exists || restriction.exists,'Target is not a member of this community','not-found');
      }
      const profile = await tx.get(ref(`users/${uid}`)); P.check(profile.exists || (actor.developer && s.type === 'global'),'Profile not found','not-found');
      const p = profile.data() || {}, restriction = plain(await tx.get(ref(restrictionPath(uid,s))));
      const assignments = await roles(tx,uid,s);
      return {uid,profileExists:profile.exists,username:p.username || '',displayName:p.realName || '',photoURL:p.photoURL || '',restriction,assignments,...(actor.developer ? {email:p.email || '',accountStatus:plain(await tx.get(ref(`accountStatus/${uid}`)))} : {})};
    }
    if (action === 'history') {
      let q = db.collection('adminAudit').orderBy('timestamp','desc').orderBy(FieldPath.documentId(),'desc').limit(50);
      if (s.type === 'community') q = q.where('communityId','==',s.communityId);
      if (s.type === 'channel') q = q.where('scopeKey','==',scopeKey(s));
      if (data.cursor) {
        const c = data.cursor;
        P.check(Number.isSafeInteger(c.seconds) && Number.isInteger(c.nanoseconds) && c.nanoseconds >= 0 && c.nanoseconds < 1e9,'Invalid history cursor','invalid-argument');
        q = q.startAfter(new T(c.seconds,c.nanoseconds),P.id(c.id));
      }
      const page = await tx.get(q);
      const entries = page.docs.map(plain).filter(entry => !data.target || [entry.target,entry.postId,entry.replyId].includes(P.id(data.target)));
      const last = page.docs.at(-1);
      return {entries, nextCursor:page.size === 50 ? {id:last.id,seconds:last.data().timestamp.seconds,nanoseconds:last.data().timestamp.nanoseconds} : null};
    }
    if (action === 'roles') {
      if (s.type === 'global') {
        let q = db.collection('globalRoles').orderBy(FieldPath.documentId()).limit(50);
        if (data.cursor) q = q.startAfter(P.id(data.cursor));
        const page = await tx.get(q);
        return {assignments:page.docs.map(plain),nextCursor:page.size === 50 ? page.docs.at(-1).id : null};
      }
      P.check(s.type === 'community','Community role assignments are managed at community scope','invalid-argument');
      const leaders = await tx.get(db.collection(`communities/${s.communityId}/adminRoles`).orderBy(FieldPath.documentId()).limit(100));
      const moderators = await tx.get(db.collection(`communities/${s.communityId}/moderators`).orderBy(FieldPath.documentId()).limit(100));
      const assignments = [...leaders.docs.map(plain),...moderators.docs.map(plain)]
        .sort((a,b) => a.role.localeCompare(b.role) || a.id.localeCompare(b.id));
      return {assignments,nextCursor:null};
    }
    if (action === 'reports') {
      P.check(s.type !== 'channel','Community scope required','invalid-argument');
      let q = db.collection('reports'); if (s.type !== 'global') q = q.where('communityId','==',s.communityId);
      q = q.orderBy(FieldPath.documentId()).limit(50);
      if (data.cursor) q = q.startAfter(P.id(data.cursor));
      const page = await tx.get(q);
      return {reports:page.docs.map(plain),nextCursor:page.size === 50 ? page.docs.at(-1).id : null};
    }
    if (action === 'posts') {
      let q = db.collection('posts');
      if (s.type !== 'global') q = q.where('communityId','==',s.communityId);
      // Filter channel on the server within a bounded community page to avoid compound indexes.
      q = q.orderBy(FieldPath.documentId()).limit(50);
      if (data.cursor) q = q.startAfter(P.id(data.cursor));
      const page = await tx.get(q);
      const posts = [];
      for (const doc of page.docs) {
        const p = doc.data(); if (s.type === 'channel' && p.channelId !== s.channelId) continue;
        const replies = await tx.get(doc.ref.collection('replies').limit(50));
        posts.push({id:doc.id,...p,replies:replies.docs.map(plain)});
      }
      return {posts,nextCursor:page.size === 50 ? page.docs.at(-1).id : null};
    }
    throw new P.Denied();
  }
  function scopeKey(s) { return JSON.stringify([s.type,s.communityId || null,s.channelId || null]); }
  async function execute(token,data) {
    P.check(data && typeof data === 'object','Request required','invalid-argument');
    const action = data.action, s = P.scope(data.scope);
    P.check(READS.has(action) || MUTATIONS.has(action),'Unknown action','invalid-argument');
    if (READS.has(action)) {
      const result = await db.runTransaction(async tx => {
        const actor = await principal(tx,token,s); await checkScope(tx,s);
        if (action !== 'context') P.authorize(actor,action,s);
        const result = await read(tx,actor,action,s,data);
        if (action === 'context') result.community = s.type !== 'global' ? await checkScope(tx,s) : null;
        return result;
      });
      if (action === 'directory' && result.authDirectory) {
        P.check(!data.cursor || (typeof data.cursor === 'string' && data.cursor.length <= 2048),'Invalid directory cursor','invalid-argument');
        const query = typeof data.query === 'string' ? data.query.trim().toLowerCase().slice(0,100) : '';
        const maxPages = query ? 10 : 1;
        let pageToken = data.cursor || undefined, nextCursor = null, scannedPages = 0;
        const matches = [];
        for (let i = 0; i < maxPages; i++) {
          const page = await auth.listUsers(50,pageToken);
          scannedPages++;
          const entries = await Promise.all(page.users.map(async user => {
            const profile = (await ref(`users/${user.uid}`).get()).data() || {};
            return {uid:user.uid,username:profile.username || '',displayName:profile.realName || user.displayName || '',email:user.email || '',disabled:user.disabled,emailVerified:user.emailVerified};
          }));
          for (const entry of entries) {
            const rank = directoryMatchRank(entry,query,true);
            if (rank !== Infinity) matches.push({entry,rank});
          }
          pageToken = page.pageToken || undefined;
          nextCursor = pageToken || null;
          if (!pageToken || matches.length >= 50) break;
        }
        matches.sort((a,b) => a.rank-b.rank || a.entry.username.localeCompare(b.entry.username) || a.entry.email.localeCompare(b.entry.email));
        return {
          users:matches.slice(0,50).map(x=>x.entry),
          nextCursor,
          searchNote:query
            ? `Searched usernames and email addresses across up to ${scannedPages*50} accounts. Includes accounts without completed profiles.`
            : 'Showing the first page of all accounts, including accounts without completed profiles.'
        };
      }
      if (action === 'details' && result.assignments && s.type === 'global') {
        const user = await auth.getUser(result.uid);
        result.email = user.email || result.email;
        result.displayName = result.displayName || user.displayName || '';
        result.authentication = {disabled:user.disabled,emailVerified:user.emailVerified,providerIds:user.providerData.map(p => p.providerId),lastSignInTime:user.metadata.lastSignInTime || null,tokensValidAfterTime:user.tokensValidAfterTime || null};
      }
      return JSON.parse(JSON.stringify(result));
    }
    const requestId = P.id(data.requestId);
    P.check(/^[a-f0-9-]{36}$/.test(requestId),'A UUID request ID is required','invalid-argument');
    const reason = P.text(data.reason,3,500,'reason');
    P.check(Number(token.auth_time)*1000 > Date.now()-15*60000,'Sign out and sign in again before administrative changes','failed-precondition');
    // Verify Auth-only targets without exposing an enumeration endpoint to scoped staff.
    let authTargetExists = false;
    if (AUTH_ACTIONS.has(action)) {
      await db.runTransaction(async tx => { const actor = await principal(tx,token,s); P.authorize(actor,action,s); P.check(s.type === 'global','Auth actions require global scope','invalid-argument'); });
      await auth.getUser(P.id(data.target)); authTargetExists = true;
    }
    const digest = createHash('sha256').update(JSON.stringify(data)).digest('hex');
    const receiptRef = ref(`adminRequests/${token.uid}_${requestId}`);
    const result = await db.runTransaction(async tx => {
      const actor = await principal(tx,token,s); P.authorize(actor,action,s);
      const community = await checkScope(tx,s);
      const previous = await tx.get(receiptRef);
      if (previous.exists) { P.check(previous.data().digest === digest,'Request ID was already used','already-exists'); return previous.data().result; }
      const rateRef = ref(`adminRateLimits/${actor.uid}`), rate = (await tx.get(rateRef)).data() || {};
      const minute = Math.floor(Date.now()/60000);
      P.check(rate.minute !== minute || rate.count < 30,'Too many administrative actions; wait a minute','resource-exhausted');
      const target = data.target ? P.id(data.target) : null;
      let targetRoles = {};
      if (target) {
        P.check((await tx.get(ref(`users/${target}`))).exists || authTargetExists,'Target profile not found','not-found');
        targetRoles = await roles(tx,target,s); P.protectTarget(actor,target,targetRoles,action);
      }
      const payload = data.payload || {};
      let auditTarget = target;
      let writes = [], external = null, reportId = null;
      const set = (path,value,merge = true) => writes.push(() => tx.set(ref(path),value,{merge}));
      const update = (path,value) => writes.push(() => tx.update(ref(path),value));
      const del = path => writes.push(() => tx.delete(ref(path)));
      const needTarget = () => P.check(target,'Target required','invalid-argument');
      if (['setRole','revokeRole'].includes(action)) {
        needTarget();
        const role = s.type === 'global' ? 'developer' : payload.role || 'moderator';
        P.check((s.type === 'global' && role === 'developer') || (s.type === 'community' && ['leader','moderator'].includes(role)),
          'Choose Developer in site-wide scope or Leader/Community Moderator in community scope','invalid-argument');
        if (role === 'leader') P.check(actor.developer,'Only the Developer can assign Community Leaders');
        if (role === 'moderator') P.check(actor.developer || (actor.leader && actor.manageModerators),'A delegated Community Leader or Developer is required to assign moderators');
        if (role !== 'developer' && action === 'setRole') await member(tx,target,s);
        const path = role === 'developer' ? globalPath(target) : role === 'leader' ? leaderPath(target,s) : modPath(target,s);
        if (action === 'revokeRole') { del(path); if (role === 'moderator') del(publicModPath(target,s)); }
        else {
          set(path,{role,manageModerators:role === 'leader' && actor.developer && payload.manageModerators === true,assignedBy:actor.uid,assignedAt:stamp()},false);
          if (role === 'moderator') set(publicModPath(target,s),{role:'moderator'},false);
        }
      } else if (action === 'updateProfile') {
        P.check(s.type === 'global','Profile management requires global scope','invalid-argument'); needTarget();
        const doc = await tx.get(ref(`users/${target}`)); P.check(doc.exists,'Profile not found','not-found');
        const name = P.username(payload.username), normalized = name.toLowerCase();
        const old = doc.data().usernameNormalized;
        const reservation = await tx.get(ref(`usernames/${normalized}`));
        P.check(!reservation.exists || reservation.data().uid === target,'Username is already taken','already-exists');
        const realName = P.text(payload.displayName,2,50,'display name'), photoURL = P.photo(payload.photoURL || '');
        update(`users/${target}`,{username:name,usernameNormalized:normalized,realName,photoURL,updatedAt:stamp()});
        set(`publicProfiles/${target}`,{uid:target,displayName:realName,username:name,photoURL,updatedAt:stamp()});
        set(`usernames/${normalized}`,{uid:target,username:name,usernameNormalized:normalized,createdAt:stamp()},false);
        if (old && old !== normalized) { P.id(old); const oldDoc = await tx.get(ref(`usernames/${old}`)); if (oldDoc.data()?.uid === target) del(`usernames/${old}`); }
      } else if (AUTH_ACTIONS.has(action)) {
        P.check(s.type === 'global','Auth actions require global scope','invalid-argument'); needTarget();
        const state = (await tx.get(ref(`accountStatus/${target}`))).data() || {};
        P.check(!state.operationUntil || millis(state.operationUntil) < Date.now(),'Another account action is in progress','failed-precondition');
        external = {action,target};
        set(`accountStatus/${target}`,{operationId:requestId,operationUntil:T.fromMillis(Date.now()+120000),...(action === 'suspend' ? {suspended:true} : {}),...(['suspend','revokeSessions'].includes(action) ? {revokedAfter:T.fromMillis(Date.now())} : {})});
      } else if (['mute','unmute','ban','unban'].includes(action)) {
        needTarget();
        P.check(s.type !== 'global','Use suspension for a site-wide restriction','invalid-argument');
        if (action === 'ban' || action === 'unban') P.check(s.type === 'community','Ban requires community scope','invalid-argument');
        if (action === 'mute' || action === 'ban') await member(tx,target,s);
        else P.check((await tx.get(ref(restrictionPath(target,s)))).exists,'Restriction not found','not-found');
        const value = action === 'mute' ? {mutedUntil:T.fromMillis(P.expiration(payload.until))} : action === 'unmute' ? {mutedUntil:T.fromMillis(0)} : {banned:action === 'ban'};
        set(restrictionPath(target,s),{...value,reason,updatedAt:stamp(),updatedBy:actor.uid});
      } else if (action === 'removeMember') {
        needTarget(); P.check(s.type === 'community','Community scope required','invalid-argument');
        const membership = await tx.get(ref(`users/${target}/memberships/${s.communityId}`));
        const stats = await tx.get(ref(`communityStats/${s.communityId}`));
        P.check(membership.exists && membership.data().role !== 'owner','Cannot remove a missing member or community owner','failed-precondition');
        P.check(stats.exists && stats.data().memberCount > 0,'Invalid membership statistics','failed-precondition');
        del(`users/${target}/memberships/${s.communityId}`); update(`communityStats/${s.communityId}`,{memberCount:stats.data().memberCount-1,updatedAt:stamp()});
        del(leaderPath(target,s));
        del(modPath(target,s));
        del(publicModPath(target,s));
        // Clean up legacy channel-specific assignments from the earlier prototype.
        for (const channel of community.channels || (builtins[s.communityId] || []).map(id => ({id}))) del(`communities/${s.communityId}/channelRoles/${channel.id}/members/${target}`);
      } else if (['deletePost','deleteReply','pinPost','lockPost'].includes(action)) {
        if (['pinPost','lockPost'].includes(action)) P.check(typeof payload.enabled === 'boolean','Choose a boolean moderation state','invalid-argument');
        const postId = P.id(payload.postId), postRef = ref(`posts/${postId}`), post = await tx.get(postRef);
        P.check(post.exists,'Post not found','not-found'); const p = post.data();
        P.check(s.type === 'channel' && p.communityId === s.communityId && p.channelId === s.channelId,'Select the exact stored community and channel for this post','permission-denied');
        P.check(!p.deleted || action === 'deletePost','Post was removed','failed-precondition');
        auditTarget = p.authorId;
        if (action === 'deleteReply') {
          const replyId = P.id(payload.replyId), reply = await tx.get(ref(`posts/${postId}/replies/${replyId}`));
          P.check(reply.exists,'Reply not found','not-found'); auditTarget = reply.data().authorId; update(`posts/${postId}/replies/${replyId}`,{deleted:true,deletedAt:stamp(),moderatedBy:actor.uid});
        } else update(`posts/${postId}`, action === 'deletePost' ? {deleted:true,deletedAt:stamp(),moderatedBy:actor.uid} : {[action === 'pinPost' ? 'pinned' : 'locked']:payload.enabled === true,moderatedBy:actor.uid,moderatedAt:stamp()});
        // Audit target is the stored content owner, never a browser-supplied UID.
        external = null;
      } else if (action === 'updateCommunity') {
        P.check(s.type === 'community','Community scope required','invalid-argument');
        set(`communities/${s.communityId}`,{name:P.text(payload.name,2,30,'community name'),description:P.text(payload.description,1,180,'description'),updatedAt:stamp()});
      } else if (action === 'saveChannel') {
        P.check(s.type === 'community','Community scope required','invalid-argument');
        const channel = {id:P.id(payload.channelId),name:P.text(payload.name,1,30,'channel name'),description:P.text(payload.description,1,120,'description')};
        P.check(channel.id.length <= 30,'Channel ID is too long','invalid-argument');
        const channels = community.channels || (builtins[s.communityId] || []).map(id => ({id,name:id,description:`${id} discussion.`}));
        const next = channels.filter(c => c.id !== channel.id); next.push(channel);
        P.check(next.length <= 30,'Maximum 30 channels','failed-precondition');
        set(`communities/${s.communityId}`,{channels:next,updatedAt:stamp()});
        set(`channelCatalog/${s.communityId}`,{ids:next.map(c => c.id),updatedAt:stamp()},false);
      } else if (action === 'submitReport') {
        P.check(s.type === 'channel','Exact channel scope required','invalid-argument');
        const postId = P.id(payload.postId), post = await tx.get(ref(`posts/${postId}`));
        P.check(post.exists && !post.data().deleted && post.data().communityId === s.communityId && post.data().channelId === s.channelId,'Report content does not match the selected scope');
        let authorId = post.data().authorId;
        if (payload.replyId) {
          const reply = await tx.get(ref(`posts/${postId}/replies/${P.id(payload.replyId)}`));
          P.check(reply.exists && !reply.data().deleted,'Reply not found','not-found'); authorId = reply.data().authorId;
        }
        const reportRateRef = ref(`reportRateLimits/${actor.uid}`), reportRate = (await tx.get(reportRateRef)).data() || {};
        const hour = Math.floor(Date.now()/3600000);
        P.check(reportRate.hour !== hour || reportRate.count < 10,'Report limit reached; try again later','resource-exhausted');
        set(reportRateRef.path,{hour,count:reportRate.hour === hour ? reportRate.count+1 : 1},false);
        reportId = createHash('sha256').update(`${actor.uid}:${requestId}`).digest('hex');
        writes.push(() => tx.create(ref(`reports/${reportId}`),{communityId:s.communityId,channelId:s.channelId,postId,replyId:payload.replyId || null,reporterId:actor.uid,target:authorId,reason,status:'open',createdAt:stamp()}));
        auditTarget = authorId;
      } else if (action === 'resolveReport') {
        P.check(s.type === 'community','Community scope required','invalid-argument');
        const reportId = P.id(payload.reportId), report = await tx.get(ref(`reports/${reportId}`));
        P.check(report.exists && report.data().communityId === s.communityId,'Report outside scope');
        update(`reports/${reportId}`,{status:'resolved',resolvedBy:actor.uid,resolvedAt:stamp(),resolution:reason});
      }
      // Read everything before any write; authorization reads participate in transaction conflict detection.
      const audit = {actor:actor.uid,target:auditTarget || payload.replyId || payload.postId || payload.reportId || s.communityId || null,scope:s,scopeKey:scopeKey(s),communityId:s.communityId || null,channelId:s.channelId || null,action,reason,timestamp:stamp(),requestId,outcome:external ? 'requested' : 'succeeded', ...(payload.postId ? {postId:payload.postId} : {}),...(payload.replyId ? {replyId:payload.replyId} : {})};
      const outcome = {status:external ? 'pending' : 'succeeded',requestId,...(external ? {external} : {}),...(reportId ? {reportId} : {})};
      for (const write of writes) write();
      tx.set(rateRef,{minute,count:rate.minute === minute ? rate.count+1 : 1});
      tx.create(db.collection('adminAudit').doc(),audit);
      tx.create(receiptRef,{actor:actor.uid,digest,result:outcome,createdAt:stamp()});
      return outcome;
    });
    if (result.status !== 'pending') return result;
    // Only this invocation may claim the external effect. A repeated callable must not send mail twice.
    const claimed = await db.runTransaction(async tx => {
      const doc = await tx.get(receiptRef);
      if (doc.data().externalStarted) return false;
      tx.update(receiptRef,{externalStarted:true}); return true;
    });
    if (!claimed) return {status:'pending',requestId,message:'Review audit history; the prior operation may still be running.'};
    const {target} = result.external;
    try {
      if (action === 'suspend') { await auth.updateUser(target,{disabled:true}); await auth.revokeRefreshTokens(target); }
      if (action === 'restore') await auth.updateUser(target,{disabled:false});
      if (action === 'revokeSessions') await auth.revokeRefreshTokens(target);
      if (action === 'passwordReset') { const user = await auth.getUser(target); P.check(user.email,'Account has no email','failed-precondition'); await sendReset(user.email); }
      await finish('succeeded');
      return {status:'succeeded',requestId};
    } catch (error) {
      await finish('failed');
      throw new P.Denied('Authentication action failed; inspect audit history. Suspension remains enforced if requested.','failed-precondition');
    }
    async function finish(outcome) {
      await db.runTransaction(async tx => {
        const state = await tx.get(ref(`accountStatus/${target}`));
        P.check(state.data()?.operationId === requestId,'Account operation changed','failed-precondition');
        tx.set(ref(`accountStatus/${target}`),{operationUntil:T.fromMillis(0),lastAuthOutcome:outcome,...(action === 'restore' && outcome === 'succeeded' ? {suspended:false} : {})},{merge:true});
        tx.update(receiptRef,{result:{status:outcome,requestId},completedAt:stamp()});
        tx.create(db.collection('adminAudit').doc(),{actor:token.uid,target,scope:s,scopeKey:scopeKey(s),communityId:s.communityId || null,channelId:s.channelId || null,action,reason,timestamp:stamp(),requestId,outcome});
      });
    }
  }
  return {execute};
}
module.exports = {createService,directoryMatchRank};
