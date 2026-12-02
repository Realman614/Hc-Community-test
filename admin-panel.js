import { adminConfig } from './admin-config.js';

const tabs = ['Directory', 'Moderation', 'Roles', 'Community', 'Reports', 'Audit'];
const host = document.createElement('dialog');
host.id = 'adminPanel';
host.className = 'hc-admin';
host.setAttribute('aria-labelledby', 'adminHeading');
host.innerHTML = `
<header class="hc-admin-header"><div><span class="hc-admin-eyebrow">HC COMMUNITY · ADMINISTRATION</span><h2 id="adminHeading">Community, in good hands.</h2><p>Manage people and discussions with clear, accountable permissions.</p></div><button type="button" data-close aria-label="Close admin panel">Close</button></header>
<p class="hc-admin-demo" ${adminConfig.emulator ? '' : 'hidden'}>Local demo — accounts and changes stay in local emulators.</p>
<p id="adminStatus" role="status" aria-live="polite"></p>
<form id="adminScopeForm" class="hc-admin-scope">
<label>Permission scope<select name="type"><option value="global">Site-wide</option><option value="community">Community</option><option value="channel">Channel</option></select></label>
<label id="adminCommunityLabel">Community<input name="communityId" list="adminCommunities" maxlength="128" placeholder="Choose a community ID"></label><datalist id="adminCommunities"></datalist>
<label id="adminChannelLabel">Channel<input name="channelId" list="adminChannels" maxlength="128" placeholder="Choose a channel ID"></label><datalist id="adminChannels"></datalist>
<button class="hc-admin-primary">Verify permissions</button></form>
<p id="adminPermission" class="hc-admin-permission">No permissions verified.</p>
<nav role="tablist" aria-label="Admin sections">${tabs.map((x, i) => `<button type="button" role="tab" id="adminTab${x}" aria-controls="adminSection${x}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}" data-tab="${x}">${x}</button>`).join('')}</nav>
<section id="adminSectionDirectory" role="tabpanel" aria-labelledby="adminTabDirectory" data-section="Directory"><div class="hc-admin-section-heading"><div><h3>People</h3><p>Find an account and review its details before taking action.</p></div></div>
<form id="adminSearch" class="hc-directory-search" autocomplete="off"><label for="adminPeopleQuery">Find a person</label><div class="hc-directory-searchbox"><span aria-hidden="true">⌕</span><input id="adminPeopleQuery" name="query" maxlength="100" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="adminSuggestions" placeholder="Search username or email…" autocomplete="off"><button type="submit" class="hc-admin-primary">Search</button></div><div id="adminSuggestions" class="hc-directory-suggestions" role="listbox" hidden></div><p class="hc-admin-help">Suggestions rank username and email matches. Community views never expose private email addresses.</p></form><div class="hc-directory-results-head"><strong id="adminResultCount">People</strong><span id="adminSearchScope">Awaiting permission verification</span></div><div id="adminUsers" class="hc-admin-user-list"></div><button type="button" id="adminMoreUsers">Load more people</button>
<div class="hc-admin-columns"><article class="hc-admin-card"><h3>Account details</h3><form id="adminLookup" class="hc-admin-inline"><label>Account UID<input name="target" required maxlength="128" placeholder="Select an account or enter a UID"></label><button>Load details</button></form><div id="adminDetails" class="hc-admin-empty">Select an account to view its status and permissions.</div><button type="button" id="adminUserHistory">View moderation history</button><button type="button" id="adminManageUser">Manage selected account</button></article>
<article class="hc-admin-card" id="adminProfileCard"><h3>Profile</h3><p class="hc-admin-help">Updates affect the profile. Historical posts keep the name used when they were written.</p><form id="adminProfile"><label>Username<input name="username" required maxlength="32"></label><label>Display name<input name="displayName" required minlength="2" maxlength="50"></label><label>Profile picture URL<input name="photoURL" type="url" placeholder="https://… (empty to remove)"></label><button>Review profile changes</button></form></article></div></section>
<section id="adminSectionModeration" role="tabpanel" aria-labelledby="adminTabModeration" data-section="Moderation" hidden><h3>Moderation</h3><p>All actions apply only to the verified scope shown above and require a reason.</p><article class="hc-admin-card"><label>Target account UID<input id="adminTarget" maxlength="128" placeholder="Select an account in the directory or enter a UID"></label><label>Mute until<input id="adminUntil" type="datetime-local"></label><p class="hc-admin-help">Mutes last up to 30 days. A community ban blocks participation and rejoining; the shared school feed remains readable.</p><div id="adminAccountActions" class="hc-admin-actions"></div></article>
<div class="hc-admin-section-heading"><div><h3>Posts & replies</h3><p>Select a channel scope to moderate its content.</p></div><button type="button" id="adminLoadPosts">Load discussions</button></div><div id="adminPosts"></div><button type="button" id="adminMorePosts">Next posts page</button></section>
<section id="adminSectionRoles" role="tabpanel" aria-labelledby="adminTabRoles" data-section="Roles" hidden><h3>Role assignments</h3><p>Role assignments are kept separately from editable profiles. Account and membership labels grant no admin authority.</p><article class="hc-admin-card"><p id="adminRoleDescription"></p><form id="adminRoleForm"><label>Account UID<input name="target" required maxlength="128" placeholder="Select a person from Directory"></label><label>Role to assign<select name="role"><option value="moderator">Community Moderator · all channels</option><option value="leader">Community Leader</option><option value="developer">Developer</option></select></label><label class="hc-admin-check"><input type="checkbox" name="manageModerators"> Allow this Community Leader to assign Community Moderators</label><div class="hc-admin-actions"><button name="intent" value="setRole">Assign role</button><button name="intent" value="revokeRole">Revoke role</button></div></form></article><button type="button" id="adminLoadRoles">Load assignments</button><div id="adminRoles"></div><button type="button" id="adminMoreRoles">Next assignments page</button></section>
<section id="adminSectionCommunity" role="tabpanel" aria-labelledby="adminTabCommunity" data-section="Community" hidden><h3>Community administration</h3><p>Choose a community scope to edit its details or channels. Existing channel IDs remain stable.</p><div class="hc-admin-columns"><article class="hc-admin-card"><h4>Community details</h4><form id="adminCommunityForm"><label>Name<input name="name" required minlength="2" maxlength="30"></label><label>Description<textarea name="description" required maxlength="180"></textarea></label><button>Review community changes</button></form></article><article class="hc-admin-card"><h4>Channel details</h4><form id="adminChannelForm"><label>Existing or new channel ID<input name="channelId" list="adminChannels" required maxlength="30"></label><label>Channel name<input name="name" required maxlength="30"></label><label>Description<textarea name="description" required maxlength="120"></textarea></label><button>Add or update channel</button></form></article></div></section>
<section id="adminSectionReports" role="tabpanel" aria-labelledby="adminTabReports" data-section="Reports" hidden><div class="hc-admin-section-heading"><div><h3>Community reports</h3><p>Member reports from real stored discussions. Resolve a report in its community scope.</p></div><button type="button" id="adminLoadReports">Load reports</button></div><div id="adminReports"></div><button type="button" id="adminMoreReports">Next reports page</button></section>
<section id="adminSectionAudit" role="tabpanel" aria-labelledby="adminTabAudit" data-section="Audit" hidden><h3>Administrative history</h3><p>Latest activity first. Auth actions stay pending until a matching success or failure is recorded.</p><div class="hc-admin-inline"><label>Filter account UID, post ID or reply ID<input id="adminAuditTarget" maxlength="128" placeholder="Optional target filter"></label><button type="button" id="adminLoadAudit">Load history</button></div><div id="adminAudit"></div><button type="button" id="adminMoreAudit">Next history page</button></section>
<dialog id="adminConfirm" aria-labelledby="adminConfirmHeading"><form method="dialog"><span class="hc-admin-eyebrow">REVIEW BEFORE CONTINUING</span><h3 id="adminConfirmHeading">Confirm administrative action</h3><p id="adminConfirmSummary"></p><dl id="adminConfirmChanges" class="hc-admin-facts"></dl><label>Reason<textarea name="reason" required minlength="3" maxlength="500" placeholder="Explain why this action is necessary."></textarea></label><p class="hc-admin-help">Your account, target, scope, reason and time will be recorded.</p><div class="hc-admin-actions"><button value="cancel" formnovalidate>Cancel</button><button value="confirm" class="hc-admin-primary">Confirm action</button></div></form></dialog>`;
document.body.append(host);
const $ = id => host.querySelector(`#${id}`);
let scope = null, context = null, target = '', busy = false, generation = 0;
let usersCursor = null, postsCursor = null, auditCursor = null, rolesCursor = null, reportsCursor = null;
let searchTimer = null, searchResults = [], searchActiveIndex = -1, searchRequest = 0;
const labels = {setRole:'Assign role',revokeRole:'Revoke role',updateProfile:'Update profile',mute:'Temporary mute',unmute:'Remove mute',ban:'Ban from community',unban:'Restore community participation',removeMember:'Remove membership',suspend:'Suspend site-wide',restore:'Restore account',passwordReset:'Send password-reset email',revokeSessions:'Revoke sessions',deletePost:'Remove post',deleteReply:'Remove reply',pinPost:'Change pin',lockPost:'Change thread lock',saveChannel:'Save channel',updateCommunity:'Update community',resolveReport:'Resolve report',submitReport:'Report discussion'};
const status = message => { $('adminStatus').textContent = message; };
const scopeLabel = s => s?.type === 'global' ? 'SITE-WIDE' : s ? `${s.type.toUpperCase()}: ${s.communityId}${s.channelId ? ` / ${s.channelId}` : ''}` : 'UNVERIFIED';
const catalog = () => window.HCCommunityCatalog?.() || [];
const can = action => context?.actions.includes(action) === true;
const stamp = v => typeof v === 'string' ? v : v && typeof v._seconds === 'number' ? new Date(v._seconds * 1000).toISOString() : v && typeof v.seconds === 'number' ? new Date(v.seconds * 1000).toISOString() : null;
function node(tag, text, className) { const el = document.createElement(tag); if (text != null) el.textContent = text; if (className) el.className = className; return el; }
function empty(id, text) { $(id).replaceChildren(node('p', text, 'hc-admin-empty')); }
function button(parent, label, fn, className) { const b = node('button',label,className); b.type = 'button'; b.addEventListener('click',() => run(fn)); parent.append(b); return b; }
function facts(parent, rows) { const dl = node('dl',null,'hc-admin-facts'); for (const [key,value] of rows) { dl.append(node('dt',key),node('dd',String(value ?? 'Not available'))); } parent.append(dl); }
function showTab(name) {
    for (const section of host.querySelectorAll('[data-section]')) section.hidden = section.dataset.section !== name;
    for (const tab of host.querySelectorAll('[data-tab]')) { const selected = tab.dataset.tab === name; tab.setAttribute('aria-selected',String(selected)); tab.tabIndex = selected ? 0 : -1; }
}
function invalidate() {
    generation++; scope = null; context = null; target = '';
    usersCursor = postsCursor = auditCursor = rolesCursor = reportsCursor = null;
    for (const id of ['adminUsers','adminDetails','adminPosts','adminRoles','adminReports','adminAudit','adminAccountActions']) $(id).replaceChildren();
    $('adminTarget').value = ''; $('adminPermission').textContent = 'No permissions verified. Verify the selected scope before continuing.';
    $('adminProfile').reset();
    $('adminLookup').reset(); $('adminRoleForm').reset(); $('adminSearch').reset(); $('adminSuggestions').hidden = true; $('adminSuggestions').replaceChildren(); $('adminResultCount').textContent = 'People'; $('adminSearchScope').textContent = 'Awaiting permission verification'; $('adminAuditTarget').value = '';
    for (const section of host.querySelectorAll('[data-section]')) for (const el of section.querySelectorAll('button,input,textarea')) el.disabled = true;
}
function scopeInputs() {
    const form = $('adminScopeForm');
    const global = form.elements.type.value === 'global', channel = form.elements.type.value === 'channel';
    $('adminCommunityLabel').hidden = global; $('adminChannelLabel').hidden = !channel;
    form.elements.communityId.required = !global; form.elements.channelId.required = channel;
    $('adminChannels').replaceChildren();
    const community = catalog().find(c => c.id === form.elements.communityId.value.trim());
    for (const c of community?.channels || []) { const option = node('option'); option.value = c.id; option.label = c.name; $('adminChannels').append(option); }
}
function renderPermissions() {
    $('adminPermission').textContent = `${scopeLabel(scope)} — ${context.developer ? 'Developer' : context.leader ? 'Community Leader' : context.moderator ? 'Community Moderator' : 'Member (no administrative access)'}`;
    for (const section of host.querySelectorAll('[data-section]')) for (const el of section.querySelectorAll('button,input,textarea')) el.disabled = false;
    for (const [id,action,allowedScope] of [['adminSearch','directory'],['adminLookup','details'],['adminProfile','updateProfile','global'],['adminRoleForm','setRole'],['adminCommunityForm','updateCommunity','community'],['adminChannelForm','saveChannel','community']]) for (const el of $(id).elements) el.disabled = !can(action) || (allowedScope && scope.type !== allowedScope);
    for (const el of $('adminRoleForm').elements) el.disabled = !can('setRole') || scope.type === 'channel';
    $('adminProfileCard').hidden = !can('updateProfile') || scope.type !== 'global';
    const roleSelect = $('adminRoleForm').elements.role;
    roleSelect.replaceChildren();
    const roleOptions = scope.type === 'global'
      ? [['developer','Developer']]
      : scope.type === 'community'
        ? (context.developer ? [['leader','Community Leader'],['moderator','Community Moderator · all channels']] : [['moderator','Community Moderator · all channels']])
        : [];
    for (const [value,label] of roleOptions) { const option = node('option',label); option.value = value; roleSelect.append(option); }
    $('adminRoleForm').elements.manageModerators.disabled = !context.developer || scope.type !== 'community' || roleSelect.value !== 'leader';
    $('adminRoleDescription').textContent = scope.type === 'global'
      ? 'Site-wide Developer assignments are managed here.'
      : scope.type === 'community'
        ? 'Community Moderators can manage posts and replies in every channel of this community. Community Leaders manage the community and can receive explicit delegation to assign moderators.'
        : 'Choose a community scope to assign or revoke Community roles. Moderators are never limited to one channel.';
    const sectionActions = {Directory:'directory',Moderation:'posts',Roles:'roles',Community:'updateCommunity',Reports:'reports',Audit:'history'};
    for (const tab of host.querySelectorAll('[data-tab]')) tab.disabled = !can(sectionActions[tab.dataset.tab]) || (tab.dataset.tab === 'Roles' && scope.type === 'channel');
    const selected = host.querySelector('[data-tab][aria-selected=true]');
    if (!selected || selected.disabled) { const next = host.querySelector('[data-tab]:not(:disabled)'); if (next) showTab(next.dataset.tab); }
    for (const [id,action] of [['adminLoadPosts','posts'],['adminLoadReports','reports'],['adminLoadAudit','history'],['adminLoadRoles','roles']]) $(id).disabled = !can(action);
    for (const id of ['adminMoreUsers','adminMorePosts','adminMoreAudit','adminMoreRoles','adminMoreReports','adminUserHistory','adminManageUser']) $(id).disabled = true;
    $('adminAccountActions').replaceChildren();
    for (const action of ['mute','unmute','ban','unban','removeMember','suspend','restore','passwordReset','revokeSessions']) {
        const auth = ['suspend','restore','passwordReset','revokeSessions'].includes(action);
        if (!can(action) || (auth ? scope.type !== 'global' : scope.type === 'global') || (['ban','unban','removeMember'].includes(action) && scope.type !== 'community')) continue;
        button($('adminAccountActions'), labels[action], () => {
            const uid = $('adminTarget').value.trim(); if (!uid) throw new Error('Select a target account first.');
            const payload = action === 'mute' ? {until:new Date($('adminUntil').value).getTime()} : {};
            if (action === 'mute' && (!Number.isFinite(payload.until) || payload.until <= Date.now() || payload.until > Date.now()+30*86400000)) throw new Error('Choose a mute expiry within the next 30 days.');
            return mutate(action,uid,payload);
        }, ['suspend','ban','removeMember'].includes(action) ? 'hc-admin-danger' : '');
    }
    const metadata = {...catalog().find(c => c.id === scope.communityId),...context.community};
    for (const key of ['name','description']) $('adminCommunityForm').elements[key].value = metadata[key] || '';
    status(context.actions.some(a => !['context','submitReport'].includes(a)) ? 'Permissions verified. Choose a section to continue.' : 'This account has ordinary member access in the selected scope.');
}
async function run(fn) {
    if (busy) return; busy = true; host.setAttribute('aria-busy','true');
    try { await fn(); } catch (error) { status(error.message || 'Operation failed. Review the audit history before retrying a security-sensitive action.'); }
    finally { busy = false; host.removeAttribute('aria-busy'); }
}
async function request(action, extra = {}) {
    if (!scope || !context) throw new Error('Verify the scope first.');
    const version = generation, result = await window.HCAdmin.request({action,scope,...extra});
    if (version !== generation) throw new Error('Scope or account changed; verify permissions again.');
    return result;
}
function confirmation(action,uid,payload) {
    return new Promise(resolve => {
        const dialog = $('adminConfirm'); dialog.querySelector('form').reset();
        $('adminConfirmHeading').textContent = labels[action] || action;
        $('adminConfirmSummary').textContent = `${labels[action] || action} • Target: ${uid || payload.replyId || payload.postId || payload.reportId || scope.communityId} • ${scopeLabel(scope)}. This operation is audited.`;
        $('adminConfirmChanges').replaceChildren();
        for (const [key,value] of Object.entries(payload)) { $('adminConfirmChanges').append(node('dt',key === 'until' ? 'Mute expires' : key),node('dd',key === 'until' ? new Date(value).toLocaleString() : String(value))); }
        dialog.returnValue = 'cancel';
        dialog.addEventListener('close',() => resolve(dialog.returnValue === 'confirm' ? dialog.querySelector('[name=reason]').value.trim() : null),{once:true}); dialog.showModal();
    });
}
async function mutate(action,uid,payload = {}) {
    if (!can(action)) throw new Error('This action is outside your permissions.');
    const version = generation, reason = await confirmation(action,uid,payload);
    if (!reason || version !== generation) return;
    if (reason.length < 3) throw new Error('Enter a reason of at least three characters.');
    const result = await request(action,{...(uid ? {target:uid} : {}),payload,reason,requestId:crypto.randomUUID()});
    status(`${labels[action] || action}: ${result.status}. Reference ${result.requestId}.`);
    if (result.status === 'succeeded') {
        if (action === 'updateProfile' && target) await details(target);
        if (['setRole','revokeRole'].includes(action)) await loadRoles();
        if (action === 'resolveReport') await loadReports();
        if (['deletePost','deleteReply','pinPost','lockPost'].includes(action)) await loadPosts();
    }
    window.dispatchEvent(new Event('hc-admin-updated'));
}
function wireForm(id,fn) { $(id).addEventListener('submit',event => { event.preventDefault(); run(() => fn(Object.fromEntries(new FormData(event.target)),event)); }); }
wireForm('adminScopeForm',async data => {
    invalidate();
    const s = {type:data.type,...(data.type !== 'global' ? {communityId:data.communityId.trim()} : {}),...(data.type === 'channel' ? {channelId:data.channelId.trim()} : {})};
    const version = generation;
    if (!window.HCAdmin) throw new Error('Firebase authentication is unavailable. Check connectivity and sign in.');
    status('Verifying permissions…');
    const result = await window.HCAdmin.request({action:'context',scope:s});
    if (version !== generation) return;
    scope = s; context = result; renderPermissions();
});
$('adminScopeForm').addEventListener('input',() => { invalidate(); scopeInputs(); });
function hideSuggestions() { $('adminSuggestions').hidden = true; $('adminSearch').elements.query.setAttribute('aria-expanded','false'); searchActiveIndex=-1; }
function chooseSuggestion(index) { const person=searchResults[index]; if(!person)return; hideSuggestions(); $('adminSearch').elements.query.value=person.username || person.email || person.displayName || person.uid; run(()=>details(person.uid)); }
function renderSuggestions(items) {
 const list=$('adminSuggestions'); list.replaceChildren(); searchResults=items.slice(0,8); searchActiveIndex=-1;
 if(!searchResults.length){ list.append(node('div','No matching people found.','hc-directory-no-match')); list.hidden=false; $('adminSearch').elements.query.setAttribute('aria-expanded','true'); return; }
 searchResults.forEach((u,index)=>{ const option=node('button',null,'hc-directory-option'); option.type='button'; option.setAttribute('role','option'); option.setAttribute('aria-selected','false'); const avatar=node('span',Array.from(u.displayName||u.username||'?')[0].toUpperCase(),'hc-admin-avatar'); const copy=node('span',null,'hc-directory-option-copy'); copy.append(node('strong',u.displayName||'Profile not completed'),node('small',['@'+(u.username||'not set'),u.email||''].filter(Boolean).join(' · '))); option.append(avatar,copy,node('span','↗','hc-directory-option-arrow')); option.addEventListener('click',()=>chooseSuggestion(index)); list.append(option); });
 list.hidden=false; $('adminSearch').elements.query.setAttribute('aria-expanded','true');
}
async function directory(next=false, queryOverride) {
 const query=queryOverride===undefined ? $('adminSearch').elements.query.value.trim() : queryOverride; const req=++searchRequest;
 if(!next){usersCursor=null;$('adminUsers').replaceChildren();}
 status(query?'Searching usernames and email addresses…':'Loading people…');
 const result=await request('directory',{query,...(next&&usersCursor?{cursor:usersCursor}:{})}); if(req!==searchRequest)return;
 usersCursor=result.nextCursor; if(!next)$('adminUsers').replaceChildren(); searchResults=result.users||[];
 for(const u of result.users){const card=node('article',null,'hc-admin-person');const avatar=node('span',Array.from(u.displayName||u.username||'?')[0].toUpperCase(),'hc-admin-avatar');const copy=node('div');copy.append(node('strong',u.displayName||'Profile not completed'),node('p',['@'+(u.username||'not set'),u.email||''].filter(Boolean).join(' · ')),node('small',u.uid));card.append(avatar,copy);if(typeof u.disabled==='boolean')card.append(node('span',u.disabled?'Suspended':u.emailVerified?'Verified':'Unverified','hc-admin-pill'));button(card,'View account',()=>details(u.uid));$('adminUsers').append(card);}
 if(!result.users.length&&!next)empty('adminUsers','No matching people found. Try a different username or email fragment.');
 $('adminMoreUsers').disabled=!usersCursor; $('adminResultCount').textContent=query?result.users.length+' matching people':result.users.length+' people shown'; $('adminSearchScope').textContent=scope.type==='global'?'Site-wide directory':'Community: '+scope.communityId; status(result.searchNote);
}
async function details(uid) {
    const result = await request('details',{target:uid}); target = uid; $('adminTarget').value = uid;
    $('adminLookup').elements.target.value = uid; $('adminRoleForm').elements.target.value = uid;
    $('adminDetails').replaceChildren();
    const role = result.assignments?.developer ? 'Developer' : result.assignments?.leader ? 'Community Leader' : result.assignments?.moderator ? 'Community Moderator' : 'Member';
    const state = {...(result.accountStatus || {}),...(result.restriction || {})};
    facts($('adminDetails'),[['Account',result.displayName || result.username || uid],['UID',uid],...(result.email ? [['Email',result.email]] : []),['Role in this scope',role],['Profile',result.profileExists === false ? 'Not completed' : 'Completed'],['Status',result.authentication?.disabled || state.suspended ? 'Suspended site-wide' : state.banned ? 'Banned from community' : 'Active'],...(state.mutedUntil ? [['Muted until',stamp(state.mutedUntil)]] : []),...(result.authentication ? [['Email verification',result.authentication.emailVerified ? 'Verified' : 'Unverified'],['Last sign-in',result.authentication.lastSignInTime || 'Never'],['Sessions valid after',result.authentication.tokensValidAfterTime || 'Not revoked']] : [])]);
    for (const key of ['username','displayName','photoURL']) $('adminProfile').elements[key].value = result[key] || '';
    for (const el of $('adminProfile').elements) el.disabled = result.profileExists === false || !can('updateProfile') || scope.type !== 'global';
    $('adminUserHistory').disabled = !can('history'); $('adminManageUser').disabled = !can('posts');
    status(`Selected ${result.displayName || result.username || uid}. Review the verified scope before acting.`);
}
$('adminSearch').addEventListener('submit',event=>{event.preventDefault();hideSuggestions();run(()=>directory(false));});
$('adminSearch').elements.query.addEventListener('input',event=>{clearTimeout(searchTimer);const q=event.target.value.trim();if(!scope||!context||!can('directory'))return;if(!q){hideSuggestions();return;}searchTimer=setTimeout(()=>run(async()=>{await directory(false,q);if(event.target.value.trim()===q)renderSuggestions(searchResults);}),250);});
$('adminSearch').elements.query.addEventListener('keydown',event=>{if($('adminSuggestions').hidden)return;const options=[...$('adminSuggestions').querySelectorAll('[role=option]')];if(event.key==='ArrowDown'||event.key==='ArrowUp'){if(!options.length)return;event.preventDefault();searchActiveIndex=(searchActiveIndex+(event.key==='ArrowDown'?1:-1)+options.length)%options.length;options.forEach((o,i)=>o.setAttribute('aria-selected',String(i===searchActiveIndex)));}else if(event.key==='Enter'&&searchActiveIndex>=0){event.preventDefault();chooseSuggestion(searchActiveIndex);}else if(event.key==='Escape')hideSuggestions();});
$('adminSearch').addEventListener('focusout',()=>setTimeout(()=>{if(! $('adminSearch').contains(document.activeElement))hideSuggestions();},120));
wireForm('adminLookup',data => details(data.target.trim()));
wireForm('adminProfile',data => { if (!target) throw new Error('Load an account first.'); return mutate('updateProfile',target,data); });
wireForm('adminRoleForm',(data,event) => mutate(event.submitter?.value || 'setRole',data.target.trim(),{role:data.role,manageModerators:data.manageModerators === 'on'}));
$('adminRoleForm').elements.role.addEventListener('change',() => { $('adminRoleForm').elements.manageModerators.disabled = !context?.developer || scope?.type !== 'community' || $('adminRoleForm').elements.role.value !== 'leader'; });
wireForm('adminCommunityForm',data => mutate('updateCommunity',null,data));
wireForm('adminChannelForm',data => mutate('saveChannel',null,data));
$('adminMoreUsers').addEventListener('click',() => run(() => directory(true)));
$('adminManageUser').addEventListener('click',() => showTab('Moderation'));
$('adminUserHistory').addEventListener('click',() => run(async () => { $('adminAuditTarget').value = target; showTab('Audit'); await history(); }));
$('adminChannelForm').elements.channelId.addEventListener('change',event => {
    const channels = context?.community?.channels || catalog().find(c => c.id === scope?.communityId)?.channels || [];
    const channel = channels.find(c => c.id === event.target.value);
    if (channel) for (const key of ['name','description']) $('adminChannelForm').elements[key].value = channel[key];
});
async function loadPosts(next = false) {
    const result = await request('posts',next && postsCursor ? {cursor:postsCursor} : {}); postsCursor = result.nextCursor; $('adminPosts').replaceChildren();
    for (const p of result.posts) {
        const card = node('article',null,'hc-admin-card'); card.append(node('small',`${p.communityId} / #${p.channelId} · ${p.id}`),node('h4',p.authorName || p.authorId),node('p',p.content));
        card.append(node('span',[p.deleted && 'Removed',p.pinned && 'Pinned',p.locked && 'Locked'].filter(Boolean).join(' · ') || 'Open discussion','hc-admin-pill'));
        if (scope.type === 'channel' && p.communityId === scope.communityId && p.channelId === scope.channelId) {
            const actions = node('div',null,'hc-admin-actions');
            if (!p.deleted) for (const [action,label,enabled] of [['deletePost','Remove post'],['pinPost',p.pinned ? 'Unpin':'Pin',!p.pinned],['lockPost',p.locked ? 'Unlock':'Lock',!p.locked]]) if (can(action)) button(actions,label,() => mutate(action,null,{postId:p.id,...(typeof enabled === 'boolean' ? {enabled} : {})}));
            card.append(actions);
            for (const r of p.replies) {
                const item = node('div',null,'hc-admin-reply'); item.append(node('strong',r.authorName || r.authorId),node('p',r.deleted ? 'Reply removed' : r.content));
                if (!p.deleted && !r.deleted && can('deleteReply')) button(item,'Remove reply',() => mutate('deleteReply',null,{postId:p.id,replyId:r.id})); card.append(item);
            }
        }
        $('adminPosts').append(card);
    }
    if (!result.posts.length) empty('adminPosts','No discussions on this page.');
    $('adminMorePosts').disabled = !postsCursor;
}
async function loadRoles(next = false) {
    const result = await request('roles',next && rolesCursor ? {cursor:rolesCursor} : {}); rolesCursor = result.nextCursor; $('adminRoles').replaceChildren();
    for (const role of result.assignments) { const card = node('article',null,'hc-admin-card'); facts(card,[['Account UID',role.id],['Role',role.role],['Assigned by',role.assignedBy],['Assigned at',stamp(role.assignedAt)],...(role.role === 'leader' ? [['May assign moderators',role.manageModerators ? 'Yes':'No']] : [])]); if (can('revokeRole')) button(card,'Revoke role',() => mutate('revokeRole',role.id,{role:role.role})); $('adminRoles').append(card); }
    if (!result.assignments.length) empty('adminRoles','No stored assignments in this scope. The founding developer retains server-protected access.');
    $('adminMoreRoles').disabled = !rolesCursor;
}
async function loadReports(next = false) {
    const result = await request('reports',next && reportsCursor ? {cursor:reportsCursor} : {}); reportsCursor = result.nextCursor; $('adminReports').replaceChildren();
    for (const report of result.reports) { const card = node('article',null,'hc-admin-card'); card.append(node('span',report.status,'hc-admin-pill'),node('h4',`${report.communityId} / #${report.channelId || 'unknown'}`),node('p',report.reason)); facts(card,[['Report',report.id],['Post',report.postId],...(report.replyId ? [['Reply',report.replyId]] : []),['Reported by',report.reporterId],['Submitted',stamp(report.createdAt)],...(report.resolution ? [['Resolution',report.resolution]] : [])]); if (can('resolveReport') && scope.type === 'community' && report.status !== 'resolved') button(card,'Resolve report',() => mutate('resolveReport',null,{reportId:report.id})); $('adminReports').append(card); }
    if (!result.reports.length) empty('adminReports','No reports on this page.');
    $('adminMoreReports').disabled = !reportsCursor;
}
async function history(next = false) {
    const result = await request('history',{...(next && auditCursor ? {cursor:auditCursor} : {}),...($('adminAuditTarget').value.trim() ? {target:$('adminAuditTarget').value.trim()} : {})}); auditCursor = result.nextCursor; $('adminAudit').replaceChildren();
    for (const entry of result.entries) { const card = node('article',null,'hc-admin-card'); card.append(node('span',entry.outcome,'hc-admin-pill'),node('h4',labels[entry.action] || entry.action),node('p',entry.reason)); facts(card,[['Time (UTC)',stamp(entry.timestamp)],['Actor',entry.actor],['Target',entry.target],['Scope',scopeLabel(entry.scope)],['Reference',entry.requestId]]); $('adminAudit').append(card); }
    if (!result.entries.length) empty('adminAudit','No matching activity on this page.');
    $('adminMoreAudit').disabled = !auditCursor;
}
for (const [id,fn] of [['adminLoadPosts',() => loadPosts()],['adminMorePosts',() => loadPosts(true)],['adminLoadRoles',() => loadRoles()],['adminMoreRoles',() => loadRoles(true)],['adminLoadReports',() => loadReports()],['adminMoreReports',() => loadReports(true)],['adminLoadAudit',() => history()],['adminMoreAudit',() => history(true)]]) $(id).addEventListener('click',() => run(fn));
for (const tab of host.querySelectorAll('[data-tab]')) {
    tab.addEventListener('click',() => showTab(tab.dataset.tab));
    tab.addEventListener('keydown',event => { if (!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return; event.preventDefault(); const enabled = [...host.querySelectorAll('[data-tab]:not(:disabled)')]; const index = enabled.indexOf(tab); const next = event.key === 'Home' ? 0 : event.key === 'End' ? enabled.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + enabled.length) % enabled.length; enabled[next].focus(); showTab(enabled[next].dataset.tab); });
}
host.querySelector('[data-close]').addEventListener('click',() => host.close());
host.addEventListener('close',() => { if ($('adminConfirm').open) $('adminConfirm').close('cancel'); invalidate(); });
window.addEventListener('hc-auth-changed',() => { if (host.open) host.close(); else invalidate(); });
document.getElementById('openAdminPanel').addEventListener('click',() => {
    invalidate(); scopeInputs(); host.showModal();
    status(adminConfig.enabled ? 'Choose a scope and verify your permissions.' : 'Admin functions are awaiting an approved backend rollout. Your normal account and discussion features remain available.');
    $('adminCommunities').replaceChildren();
    for (const c of catalog()) { const option = node('option'); option.value = c.id; option.label = c.name; $('adminCommunities').append(option); }
});
invalidate();
