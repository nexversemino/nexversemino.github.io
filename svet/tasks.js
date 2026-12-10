const API = 'https://live.morfiai.eu/api/tasks.php';
const dock = document.getElementById('laya-task-dock');
if (dock && !new URLSearchParams(location.search).has('embed')) {
  const form = document.getElementById('laya-task-form');
  const select = document.getElementById('laya-task-action');
  const button = document.getElementById('laya-task-send');
  const status = document.getElementById('laya-task-status');
  const valid = value => typeof value === 'string' && /^[a-f0-9]{32}$/.test(value);
  let receipt = '';
  try { const saved = sessionStorage.getItem('laya-task'); if (valid(saved)) receipt = saved; } catch {}
  let online = false;
  let sending = false;
  let refreshing = false;
  let waitUntil = 0;
  let state = null;

  function setText(text) {
    if (status.textContent !== text) status.textContent = text;
  }
  function updateButton() {
    button.disabled = !online || sending || Date.now() < waitUntil || ['pending', 'running'].includes(state);
  }
  function record(data) {
    online = data.online === true;
    if (data.task && valid(data.task.id)) {
      state = data.task.status;
      if (state === 'pending') setText('Úkol čeká ve frontě.');
      else if (state === 'running') setText('Laya úkol převzala.');
      else if (state === 'done') setText('Laya úkol dokončila.');
      else if (state === 'failed') setText('Laya úkol nedokončila. Zkus jiný nebo to zkus později.');
    } else if (receipt && data.task === null) {
      receipt = '';
      state = null;
      try { sessionStorage.removeItem('laya-task'); } catch {}
    }
    if (!receipt && Date.now() >= waitUntil) {
      setText(online ? 'Vyber úkol. Ovlivní jen hru.' : 'Laya teď nemůže přijímat úkoly.');
    }
    updateButton();
  }
  async function check() {
    if (document.hidden || sending || refreshing) return;
    refreshing = true;
    const before = receipt;
    try {
      const result = await fetch(API + (before ? '?id=' + before : ''), { cache: 'no-store', signal: AbortSignal.timeout(6000) });
      if (!result.ok) throw new Error('offline');
      const data = await result.json();
      if (before === receipt && !sending) record(data);
    } catch {
      online = false;
      if (!sending) setText('Úkoly teď nejsou dostupné. Živý náhled může dál běžet.');
      updateButton();
    } finally { refreshing = false; }
  }
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (button.disabled || !['explore', 'land', 'river'].includes(select.value)) return;
    sending = true;
    updateButton();
    setText('Posílám úkol…');
    try {
      const result = await fetch(API, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: select.value }), cache: 'no-store', signal: AbortSignal.timeout(7000)
      });
      const data = await result.json();
      if (!result.ok || !valid(data.task?.id)) {
        if (result.status === 429) { waitUntil = Date.now() + 18000; setText('Zkus to za chvíli, teď je ve frontě moc úkolů.'); }
        else { online = false; setText('Úkol se nepodařilo odeslat.'); }
      } else {
        receipt = data.task.id;
        try { sessionStorage.setItem('laya-task', receipt); } catch {}
        record({ ...data, online: true });
      }
    } catch {
      online = false;
      setText('Spojení vypadlo. Úkol se nepodařilo ověřit.');
    } finally { sending = false; updateButton(); }
  });
  setInterval(() => { if (dock.open || receipt) check(); }, 2800);
  dock.addEventListener('toggle', () => { if (dock.open) check(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && dock.open) check(); });
}
