// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';

import { censorCard, drawBlackout } from '../src/blackout-dom.ts';
import type { BlackoutRecord } from '../src/blackout.ts';

const card = (html: string, className = ''): HTMLElement => {
  const li = document.createElement('li');
  li.className = `chat-message ${className}`;
  li.innerHTML = html;
  return li;
};
const same = (html: string) => html;
const record = (extra: Partial<BlackoutRecord> = {}): BlackoutRecord => ({
  _id: 'a', timestamp: 1, bars: [], rolls: [], system: {}, sender: null, ...extra,
});

/** As PF2e Workbench draws it: the message's own flavor just says "Wall of Fire". */
const drawn = `<header><h4 class="message-sender">Dr. Nutty</h4></header><span class="flavor-text">
  <h4 class="action"><strong>A spell<p data-visibility="gm">(Wall of Fire)</p></strong></h4>
  <div class="tags"><span class="tag">Fire</span><i class="repost"></i></div>
  <div class="tags modifiers"><span class="tag" data-visibility="gm">4d6 + 4 <b data-visibility="gm">Slashing</b></span></div>
  <a data-owner-title="DC 30" title="DC 30">save</a></span>`;

describe('censorCard', () => {
  it('goes by what the GM sees greyed, not by the source, which names the spell', () => {
    const cut = censorCard(card(drawn), { flavor: '<h4>Wall of Fire</h4>', content: '16' });
    expect(cut.flavor).not.toMatch(/Wall of Fire|Slashing|4d6|DC 30|repost/);
    expect(cut.flavor).toContain('A spell');
    expect(cut.flavor).toContain('Fire</span>');
    expect(cut.flavor).toContain('<span class="invisi-bar invisi-bar-block" data-invisi-bar="0">');
    expect(cut.flavor).toContain('<span class="invisi-bar" data-invisi-bar="1">');
    expect(cut.bars).toHaveLength(2);
    expect(cut.texts).toEqual(['(Wall of Fire)', '4d6 + 4 ', 'Slashing']);
    expect(cut.content).toBe('16');
    expect(cut.hideSender).toBe(false);
  });

  it("covers what PF2e Toolbelt's Anonymous tool greys with only a class on the card", () => {
    const cut = censorCard(card(drawn, 'pf2e-toolbelt-anonymous-gm'), {
      content: '<div class="card-content">Burns</div><button>Save</button>',
    });
    expect(cut.flavor).not.toContain('A spell');
    expect(cut.bars[0]).toMatch(/^<h4 class="action" data-visibility="gm">/);
    expect(cut.content).toMatch(/^<span .*<\/span><button>Save<\/button>$/);
  });

  it('reads the source when the card has no flavor, and spots a hidden sender', () => {
    const li = card('<h4 class="message-sender" data-visibility="gm">Dr. Nutty</h4>');
    expect(censorCard(li, { flavor: 'x<i data-visibility="gm">y</i>' })).toMatchObject({ bars: ['<i data-visibility="gm">y</i>'], hideSender: true });
    expect(censorCard(li, {})).toMatchObject({ flavor: '', content: '', bars: [] });
  });
});

describe('drawBlackout', () => {
  const roll = '<div class="dice-roll"><div class="dice-formula" data-visibility="gm">16</div><div class="dice-tooltip"></div><h4 class="dice-total">16</h4></div>';
  const revealed = () =>
    card(`<h4 class="message-sender">lewis</h4><span data-invisi-bar="0" class="invisi-bar"></span><span data-invisi-bar="9" class="invisi-bar"></span>
      <div class="message-content">${roll}</div>`);

  it('leaves a player with bars, the formula included, and the total', () => {
    const li = revealed();
    drawBlackout(li, [0, 4], undefined, same, 'Hidden by the GM');
    expect(li.classList.contains('invisi-blackout')).toBe(true);
    expect(li.querySelectorAll('.invisi-bar[aria-label="Hidden by the GM"]')).toHaveLength(3);
    expect(li.querySelector('.dice-formula')!.textContent).toBe('\u00a0');
    expect(li.querySelector('.dice-tooltip')).toBeNull();
    expect(li.querySelector('.dice-total')!.textContent).toBe('16');
  });

  it('puts the hidden parts back for a GM who has them, cleaned, and leaves an unknown bar be', () => {
    const li = revealed();
    const cleaned: string[] = [];
    drawBlackout(li, [0], record({ bars: ['<b data-visibility="gm">Wall of Fire</b>'], sender: 'Dr. Nutty' }), (h) => (cleaned.push(h), h), '');
    expect(li.querySelector('b')!.textContent).toBe('Wall of Fire');
    expect(cleaned).toHaveLength(1);
    expect(li.querySelectorAll('[data-invisi-bar]')).toHaveLength(1);
    expect(li.querySelector<HTMLElement>('.message-sender')!.dataset['visibility']).toBe('gm');
    expect(li.querySelector('.message-sender')!.textContent).toBe('Dr. Nutty');
    expect(li.querySelector('.dice-formula')!.textContent).toBe('16');
  });

  it('does not touch a sender everyone may see, or a card outside a roll', () => {
    const li = card('<h4 class="message-sender">lewis</h4><div class="message-content"><i class="dice-formula">1</i></div>');
    drawBlackout(li, [], record(), same, '');
    expect(li.querySelector('.message-sender')!.textContent).toBe('lewis');
    drawBlackout(li, [0], undefined, same, 'x');
    expect(li.querySelector('.dice-formula')!.textContent).toBe('\u00a0');
  });
});
