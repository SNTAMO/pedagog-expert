/**
 * `- [ ] пункт` из markdown → список `.checklist` БЕЗ `<input>`.
 *
 * remark-gfm разбирает такие пункты как задачи и без этого плагина рисует
 * серые отключённые чекбоксы `<input type="checkbox" disabled>` — на статье
 * это выглядит как сломанная форма, а в тексте статики остаётся «[ ]».
 * Промпт фабрики просит чек-листы обычным списком, но писатель нарушает,
 * и гейта на это нет (аудит 2026-09-08, п. F1). Поэтому страхуемся на
 * рендере: список получает класс `checklist`, пункты — `is-done` для `[x]`,
 * а поле `checked` снимается, чтобы mdast-util-to-hast не вставил input.
 *
 * Зависимостей нет намеренно: обход дерева — десять строк, а unist-util-visit
 * приезжает только транзитивно и может исчезнуть при обновлении next-mdx-remote.
 */
type Node = {
  type: string;
  children?: Node[];
  checked?: boolean | null;
  data?: { hProperties?: Record<string, unknown> } & Record<string, unknown>;
};

function walk(node: Node, fn: (n: Node) => void) {
  fn(node);
  for (const child of node.children ?? []) walk(child, fn);
}

function addClass(node: Node, name: string) {
  const data = (node.data ??= {});
  const props = (data.hProperties ??= {});
  const prev = props.className;
  const list = Array.isArray(prev) ? prev : typeof prev === 'string' ? prev.split(/\s+/) : [];
  if (!list.includes(name)) list.push(name);
  props.className = list;
}

export default function remarkChecklist() {
  return (tree: Node) => {
    walk(tree, (node) => {
      if (node.type !== 'list' || !node.children) return;
      const items = node.children.filter((li) => li.type === 'listItem');
      if (!items.some((li) => typeof li.checked === 'boolean')) return;
      addClass(node, 'checklist');
      for (const li of items) {
        if (li.checked === true) addClass(li, 'is-done');
        li.checked = null;
      }
    });
  };
}
