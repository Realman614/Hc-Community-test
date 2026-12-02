'use strict';
const ROOT_UID = 'QTTZIpXc36Pdc6Tf5urjHcD84dV2';
class Denied extends Error { constructor(message = 'Permission denied', code = 'permission-denied') { super(message); this.code = code; } }
function check(ok, message, code) { if (!ok) throw new Denied(message, code); }
function id(value) {
  check(typeof value === 'string' && value.length > 0 && value.length <= 128 && !/[\/\u0000-\u001f\u007f]/u.test(value) && !['.', '..'].includes(value), 'Invalid document ID', 'invalid-argument'); return value;
}
function scope(value = {}) {
  check(value && typeof value === 'object', 'Invalid scope', 'invalid-argument');
  if (value.type === 'global') return { type: 'global' };
  check(['community', 'channel'].includes(value.type), 'Choose an exact scope', 'invalid-argument');
  return { type: value.type, communityId: id(value.communityId), ...(value.type === 'channel' ? { channelId: id(value.channelId) } : {}) };
}
function authorize(actor, action, s) {
  if (actor.developer) return;
  const leader = actor.leader === true && s.type !== 'global';
  const moderator = actor.moderator === true && s.type === 'channel';
  if (action === 'submitReport') { check(actor.member === true && s.type === 'channel'); return; }
  if (action === 'roles') { check(leader && s.type === 'community'); return; }
  if (['directory', 'details', 'history', 'reports', 'posts'].includes(action)) { check(leader || (moderator && ['posts', 'history'].includes(action))); return; }
  if (['deletePost', 'deleteReply', 'pinPost', 'lockPost', 'mute', 'unmute'].includes(action)) { check(leader || moderator); return; }
  if (['ban', 'unban', 'removeMember', 'updateCommunity', 'saveChannel', 'resolveReport'].includes(action)) { check(leader); return; }
  if (action === 'setRole' || action === 'revokeRole') { check(leader && actor.manageModerators && s.type === 'community'); return; }
  throw new Denied();
}
function protectTarget(actor, target, targetRoles, action) {
  if (!['setRole','revokeRole','suspend','restore','mute','unmute','ban','unban','removeMember','revokeSessions'].includes(action)) return;
  check(target !== ROOT_UID, 'The founding developer account is protected');
  check(target !== actor.uid, 'Administrative self-actions are not permitted');
  if (!actor.developer) check(!targetRoles.developer && !targetRoles.leader && !(actor.moderator && targetRoles.moderator), 'Cannot manage an account with equal or higher authority');
}
function text(value, min, max, label) { check(typeof value === 'string' && Array.from(value.trim()).length >= min && Array.from(value.trim()).length <= max, `Invalid ${label}`, 'invalid-argument'); return value.trim(); }
function expiration(value, now = Date.now()) { check(Number.isSafeInteger(value) && value > now && value <= now + 30 * 86400000, 'Expiry must be within the next 30 days', 'invalid-argument'); return value; }
function username(value) { const name = text(value,1,32,'username'); id(name.toLowerCase()); return name; }
function photo(value) { if (value === '') return ''; let url; try { url = new URL(text(value,1,2048,'photo URL')); } catch { throw new Denied('Invalid photo URL','invalid-argument'); } check(url.protocol === 'https:' && !url.username && !url.password,'Use an HTTPS photo URL','invalid-argument'); return url.href; }
module.exports = { ROOT_UID, Denied, check, id, scope, authorize, protectTarget, text, expiration, username, photo };
