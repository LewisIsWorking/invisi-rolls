/**
 * The HTML half of a blacked out reveal. What counts as GM-only is what is GM-only ON THE GM'S CARD,
 * not in the message's source: PF2e marks its own parts in the source, but modules mark theirs only
 * while drawing (PF2e Workbench turns "Wall of Fire" into "A spell (Wall of Fire)" that way), so their
 * source still names what they hide.
 */
import type { BlackoutRecord, Censored } from './blackout.ts';

const GM_ONLY = '[data-visibility="gm"]';
/** PF2e Toolbelt's Anonymous tool greys these with a class on the card, and leaves no mark on them. */
const TOOLBELT_CARD = 'pf2e-toolbelt-anonymous-gm';
const TOOLBELT_ONLY = '.card-header, .card-content, .action, footer';
const INLINE = new Set(['A', 'B', 'EM', 'I', 'SPAN', 'STRONG']);

function censorHtml(html: string, toolbelt: boolean, bars: string[], texts: string[]): string {
  const template = document.createElement('template');
  template.innerHTML = html;
  const root = template.content;
  // PF2e adds its repost icons again every time it draws a card.
  root.querySelectorAll('i.repost, [data-repost]').forEach((e) => e.remove());
  root.querySelectorAll<HTMLElement>('[data-owner-title]').forEach((e) => {
    e.removeAttribute('data-owner-title');
    e.removeAttribute('title');
  });
  const selector = toolbelt ? `${GM_ONLY}, ${TOOLBELT_ONLY}` : GM_ONLY;
  for (const element of root.querySelectorAll<HTMLElement>(selector)) {
    if (element.parentElement?.closest(selector)) continue;
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) texts.push(walker.currentNode.textContent as string);
    const bar = document.createElement('span');
    bar.className = INLINE.has(element.tagName) ? 'invisi-bar' : 'invisi-bar invisi-bar-block';
    bar.dataset['invisiBar'] = String(bars.length);
    bar.textContent = '\u00a0';
    element.dataset['visibility'] = 'gm';
    bars.push(element.outerHTML);
    element.replaceWith(bar);
  }
  return template.innerHTML;
}

/** Read the GM's card and return the message's HTML with a bar in place of everything GM-only. */
export function censorCard(card: HTMLElement, source: { flavor?: unknown; content?: unknown }): Censored {
  const bars: string[] = [];
  const texts: string[] = [];
  const toolbelt = card.classList.contains(TOOLBELT_CARD);
  const drawn = card.querySelector('.flavor-text');
  return {
    flavor: censorHtml(drawn ? drawn.innerHTML : String(source.flavor ?? ''), toolbelt, bars, texts),
    content: censorHtml(String(source.content ?? ''), toolbelt, bars, texts),
    bars,
    texts,
    hideSender: card.querySelector(`.message-sender${GM_ONLY}`) !== null,
  };
}

/**
 * Finish drawing a blacked out card. With a record (a GM who has it) the hidden parts go back in,
 * marked GM-only, and the stylesheet blacks them out until hovered. Without one there is nothing to
 * put back: the bars stay, and each hidden formula becomes one too.
 */
export function drawBlackout(
  card: HTMLElement,
  hiddenRolls: number[],
  record: BlackoutRecord | undefined,
  clean: (html: string) => string,
  label: string,
): void {
  card.classList.add('invisi-blackout');
  if (!record) {
    const formulas = card.querySelectorAll<HTMLElement>('.message-content .dice-formula');
    for (const i of hiddenRolls) {
      const formula = formulas[i];
      if (!formula) continue;
      formula.closest('.dice-roll')?.querySelector('.dice-tooltip')?.remove();
      delete formula.dataset['visibility'];
      formula.classList.add('invisi-bar', 'invisi-bar-block');
      formula.textContent = '\u00a0';
    }
    card.querySelectorAll('.invisi-bar').forEach((bar) => bar.setAttribute('aria-label', label));
    return;
  }
  for (const bar of card.querySelectorAll<HTMLElement>('[data-invisi-bar]')) {
    const html = record.bars[Number(bar.dataset['invisiBar'])];
    if (html === undefined) continue;
    const template = document.createElement('template');
    template.innerHTML = clean(html);
    bar.replaceWith(template.content);
  }
  const sender = card.querySelector<HTMLElement>('.message-sender');
  if (sender && record.sender !== null) {
    sender.textContent = record.sender;
    sender.dataset['visibility'] = 'gm';
  }
}
