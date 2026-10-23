// Member reporting shares the authenticated backend; all content scope is rechecked there.
const dialog = document.createElement('dialog');
dialog.className = 'hc-report';
dialog.id = 'reportDialog';
dialog.setAttribute('aria-labelledby','reportHeading');
dialog.innerHTML = `<form id="reportForm"><h2 id="reportHeading">Report a discussion</h2><p id="reportScope"></p><p>Tell the community moderation team what needs attention. Your report will be recorded with your account and the discussion's scope.</p><label>Reason<textarea name="reason" required minlength="3" maxlength="500" placeholder="Explain the problem without including private information."></textarea></label><p id="reportStatus" role="status" aria-live="polite"></p><button type="button" id="cancelReport" class="secondary-app-btn">Cancel</button><button type="submit" class="primary-app-btn">Send report</button></form>`;
document.body.append(dialog);
let content = null, sending = false;
const status = document.getElementById('reportStatus');
window.addEventListener('hc-report-requested',event => {
    if (sending) return;
    content = {...event.detail};
    document.getElementById('reportForm').reset();
    status.textContent = '';
    document.getElementById('reportScope').textContent = `Community: ${content.communityId} / Channel: ${content.channelId} · ${content.replyId ? 'Reply' : 'Post'}`;
    if (!dialog.open) dialog.showModal();
});
document.getElementById('cancelReport').addEventListener('click',() => dialog.close());
window.addEventListener('hc-auth-changed',() => {content = null; if (dialog.open) dialog.close();});
document.getElementById('reportForm').addEventListener('submit',async event => {
    event.preventDefault();
    if (sending || !content) return;
    const selected = {...content};
    const reason = event.target.elements.reason.value.trim();
    if (reason.length < 3) {status.textContent = 'Enter a reason of at least three characters.';return;}
    sending = true;
    const submit = event.target.querySelector('[type=submit]'); submit.disabled = true;
    status.textContent = 'Sending report…';
    try {
        if (!window.HCAdmin) throw new Error('Sign in before submitting a report.');
        await window.HCAdmin.request({action:'submitReport',scope:{type:'channel',communityId:selected.communityId,channelId:selected.channelId},payload:{postId:selected.postId,...(selected.replyId ? {replyId:selected.replyId} : {})},reason,requestId:crypto.randomUUID()});
        if (content && content.postId === selected.postId && content.replyId === selected.replyId) {status.textContent = 'Report sent to the community moderation team. Thank you.';content = null;}
    } catch (error) {status.textContent = error.message || 'Could not submit this report. Please try again later.';}
    finally {sending = false; submit.disabled = false;}
});
