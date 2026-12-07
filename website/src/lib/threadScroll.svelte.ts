// Shared bottom-follow scroll behavior for the discussion and feedback panels.
// A panel that could scroll and sat at the bottom stays at the bottom so new
// messages arrive in view; one now showing another thread starts at the top.
// The declarative panel keeps its element (and its scroll position) across
// unrelated updates, so $effect.pre captures the position before Svelte touches
// the DOM and the plain $effect restores it after: bottom-follow within
// BOTTOM_SLACK, mid-thread positions kept, and a threadKey change (question or
// explore timestamp for discussion, constant for feedback) resets to the top.
// The panel binds its message list element to the returned `el` and passes a
// key function plus a subscribe function that reads everything the panel
// renders from, so both effects re-run before/after each of its updates.
interface ScrollPosition {
  key: string | null;
  top: number;
  bottom: boolean;
}

interface ThreadScroll {
  el: HTMLElement | null;
}

export function threadScroll(threadKey: () => string, subscribe: () => void): ThreadScroll {
  const BOTTOM_SLACK = 32; // px from the bottom that still counts as following the thread
  let el = $state<HTMLElement | null>(null);
  let shownThread: string | null = null;
  let preScroll: ScrollPosition | null = null;
  // True when the element sits within slack px of its scroll bottom.
  function nearBottom(node: HTMLElement, slack: number): boolean {
    return (
      node.scrollHeight > node.clientHeight + slack &&
      node.scrollHeight - node.scrollTop - node.clientHeight <= slack
    );
  }
  // Snapshot the position before an update: the thread key it belongs to, the
  // top, and whether it was following the bottom. Null when there is no list.
  function capturePre(node: HTMLElement | null, slack: number): ScrollPosition | null {
    return (
      node && {
        key: shownThread,
        top: node.scrollTop,
        bottom: nearBottom(node, slack),
      }
    );
  }
  // Restore the position after an update: keep the bottom when following,
  // keep the top mid-thread, and reset to the top on a thread change.
  function restoreScroll(node: HTMLElement, key: string, pre: ScrollPosition | null): void {
    if (pre && pre.key === key) node.scrollTop = pre.bottom ? node.scrollHeight : pre.top;
    else node.scrollTop = 0;
  }
  $effect.pre(() => {
    // Subscribe to everything the panel renders from, so this runs before each of its updates.
    subscribe();
    preScroll = capturePre(el, BOTTOM_SLACK);
  });
  $effect(() => {
    subscribe();
    const node = el;
    const key = threadKey();
    shownThread = key;
    if (!node) return;
    restoreScroll(node, key, preScroll);
  });
  return {
    get el() {
      return el;
    },
    set el(v: HTMLElement | null) {
      el = v;
    },
  };
}
