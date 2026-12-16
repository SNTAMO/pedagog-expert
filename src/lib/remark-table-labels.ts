/**
 * Ячейкам markdown-таблицы — подпись из шапки: `<td data-label="Стяжка">`.
 *
 * Когда колонкам тесно (телефон, широкая таблица в колонке статьи), CSS
 * раскладывает строки карточками, а шапку прячет. Без подписи в карточке
 * остаются голые значения — «Обычно нужна», «Низкая» — и непонятно, к чему
 * они относятся (статья про тёплый пол, 06.10.2026). Подпись выводит
 * `td::before { content: attr(data-label) }` в globals.css.
 *
 * Зависимостей нет по той же причине, что у remark-checklist.
 */
type Node = {
  type: string;
  value?: string;
  children?: Node[];
  data?: { hProperties?: Record<string, unknown> } & Record<string, unknown>;
};

function text(node: Node): string {
  if (typeof node.value === 'string') return node.value;
  return (node.children ?? []).map(text).join('');
}

function walk(node: Node, fn: (n: Node) => void) {
  fn(node);
  for (const child of node.children ?? []) walk(child, fn);
}

export default function remarkTableLabels() {
  return (tree: Node) => {
    walk(tree, (node) => {
      if (node.type !== 'table' || !node.children?.length) return;
      const [head, ...rows] = node.children;
      const labels = (head.children ?? []).map((cell) => text(cell).replace(/\s+/g, ' ').trim());
      for (const row of rows) {
        (row.children ?? []).forEach((cell, i) => {
          if (!labels[i]) return;
          const data = (cell.data ??= {});
          (data.hProperties ??= {}).dataLabel = labels[i];
        });
      }
    });
  };
}
