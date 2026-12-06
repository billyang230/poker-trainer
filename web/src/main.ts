import { h } from './ui/dom';
import { renderL1View } from './ui/l1View';
import { renderRangeView } from './ui/rangeView';

const app = document.getElementById('app');

const TABS = [
  { id: 'l1', label: 'L1 練習', render: renderL1View },
  { id: 'ranges', label: '範圍表', render: renderRangeView },
] as const;

if (app) {
  const nav = h('nav', { class: 'tabs', role: 'tablist' });
  const view = h('div', { id: 'view' });
  const select = (id: string): void => {
    const tab = TABS.find((t) => t.id === id) ?? TABS[0];
    nav.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === tab.id)));
    tab.render(view);
  };
  for (const t of TABS) {
    const b = h('button', { type: 'button', role: 'tab', class: 'tab' }, t.label);
    b.dataset.tab = t.id;
    b.addEventListener('click', () => select(t.id));
    nav.append(b);
  }
  app.replaceChildren(nav, view);
  select('l1');
}
