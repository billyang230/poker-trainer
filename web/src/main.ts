const rows: Array<{ position: string; note: string; tag: string }> = [
  { position: 'UTG', note: 'RFI 13.3%（176 組合）：77+, A2s–AKs, KQs, KJs, KTs, QJs, JTs, ATo+, KQo', tag: '教練 v1.0' },
  { position: 'HJ', note: 'RFI 16.4%（218 組合）：UTG 再放寬一檔', tag: '教練 v1.0' },
  { position: 'CO', note: 'RFI 26.7%（354 組合）', tag: '教練 v1.0' },
  { position: 'BTN', note: 'RFI 42.1%（558 組合），六人桌最寬', tag: '教練 v1.0' },
  { position: 'SB', note: 'RFI 38.2%（506 組合），raise-or-fold，是 BTN 的子集', tag: '教練 v1.0' },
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
