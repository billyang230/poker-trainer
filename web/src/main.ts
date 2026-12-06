const rows: Array<{ position: string; note: string; tag: string }> = [
  { position: 'UTG', note: '教練確認：77+, A2s-AKs, KQs, KJs, KTs, QJs, JTs, ATo+, KQo', tag: '已確認' },
  { position: 'HJ', note: '暫定：比 UTG 放寬一檔', tag: '暫定' },
  { position: 'CO', note: '暫定：比 HJ 放寬一檔', tag: '暫定' },
  { position: 'BTN', note: '暫定：比 CO 放寬一檔', tag: '暫定' },
  { position: 'SB', note: '暫定：比 BTN 放寬一檔', tag: '暫定' },
];

const list = document.getElementById('range-summary');
if (list) {
  for (const row of rows) {
    const li = document.createElement('li');
    const left = document.createElement('div');
    left.innerHTML = `<strong>${row.position}</strong><div class="muted">${row.note}</div>`;
    const tag = document.createElement('span');
    tag.className = 'tag';
    tag.textContent = row.tag;
    li.append(left, tag);
    list.append(li);
  }
}
