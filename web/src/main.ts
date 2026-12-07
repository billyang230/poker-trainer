import { h } from './ui/dom';
import { renderChartView } from './ui/chartView';
import { renderL1View } from './ui/l1View';
import { renderRangeView } from './ui/rangeView';

const app = document.getElementById('app');

const TABS = [
  { id: 'l1', label: 'L1 練習', render: renderL1View },
  { id: 'ranges', label: '範圍表', render: renderRangeView },
  { id: 'chart', label: '起手牌總表', render: renderChartView },
] as const;

type TabId = (typeof TABS)[number]['id'];

function tabFromHash(): TabId {
  const id = location.hash.replace(/^#/, '');
  return TABS.some((t) => t.id === id) ? (id as TabId) : 'l1';
}

if (app) {
  const nav = h('nav', { class: 'tabs', role: 'tablist', 'aria-label': '主選單' });
  const view = h('div', { id: 'view' });
  const page = document.querySelector('.page');
  const select = (id: string, updateHash = true): void => {
    const tab = TABS.find((t) => t.id === id) ?? TABS[0];
    nav.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === tab.id)));
    page?.classList.toggle('wide', tab.id === 'chart');
    tab.render(view);
    if (updateHash) {
      const next = `#${tab.id}`;
      if (location.hash !== next) history.replaceState(null, '', next);
    }
  };
  for (const t of TABS) {
    const b = h('button', { type: 'button', role: 'tab', class: 'tab' }, t.label);
    b.dataset.tab = t.id;
    b.addEventListener('click', () => select(t.id));
    nav.append(b);
  }
  app.replaceChildren(nav, view);
  window.addEventListener('hashchange', () => select(tabFromHash(), false));
  select(tabFromHash());
}
