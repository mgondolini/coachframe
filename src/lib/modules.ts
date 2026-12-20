/**
 * Albero dei moduli (A-08): moduli principali e sottomoduli, al massimo due livelli,
 * ognuno nell'ordine scelto dalla coach.
 */

/** Tema di un modulo principale: i sottomoduli prendono quello del genitore. */
export type ModuleTopic = { id: string; name: string; color: string; archived: boolean };

export type ModuleRow = {
  id: string;
  parentId: string | null;
  title: string;
  description: string;
  alwaysIncluded: boolean;
  position: number;
  /** Solo per i moduli principali; assente o null = nessun tema. */
  topic?: ModuleTopic | null;
};

export type ModuleNode = ModuleRow & {
  /** Video del modulo stesso, senza quelli dei sottomoduli. */
  videoCount: number;
  children: (ModuleRow & { videoCount: number; children: [] })[];
};

function byPosition(a: ModuleRow, b: ModuleRow): number {
  return a.position - b.position || a.title.localeCompare(b.title, "it");
}

/** Albero ordinato. Un sottomodulo il cui genitore non c'è viene ignorato. */
export function buildModuleTree(
  rows: ModuleRow[],
  videoCounts: ReadonlyMap<string, number> = new Map(),
): ModuleNode[] {
  const count = (id: string) => videoCounts.get(id) ?? 0;
  const roots = rows.filter((row) => row.parentId === null).sort(byPosition);
  return roots.map((root) => ({
    ...root,
    videoCount: count(root.id),
    children: rows
      .filter((row) => row.parentId === root.id)
      .sort(byPosition)
      .map((child) => ({ ...child, videoCount: count(child.id), children: [] as [] })),
  }));
}

/** Video del modulo e dei suoi sottomoduli. */
export function totalVideos(node: ModuleNode): number {
  return node.videoCount + node.children.reduce((sum, child) => sum + child.videoCount, 0);
}

/** Un modulo si elimina solo se non ha video né sottomoduli (A-09). */
export function canDeleteModule(node: { videoCount: number; children: unknown[] }): boolean {
  return node.videoCount === 0 && node.children.length === 0;
}

export type ModuleOption = { id: string; title: string; parentTitle: string | null };

/** Moduli per il menu "Modulo" di un video: ogni principale seguito dai suoi sottomoduli. */
export function moduleOptions(tree: ModuleNode[]): ModuleOption[] {
  return tree.flatMap((root) => [
    { id: root.id, title: root.title, parentTitle: null },
    ...root.children.map((child) => ({
      id: child.id,
      title: child.title,
      parentTitle: root.title,
    })),
  ]);
}

/** Il modulo e, se è un sottomodulo, il suo genitore. */
export function findModule(
  tree: ModuleNode[],
  id: string | null | undefined,
): { module: ModuleNode | ModuleNode["children"][number]; parent: ModuleNode | null } | null {
  if (!id) return null;
  for (const root of tree) {
    if (root.id === id) return { module: root, parent: null };
    const child = root.children.find((item) => item.id === id);
    if (child) return { module: child, parent: root };
  }
  return null;
}

/** Nuovo ordine dopo il trascinamento: l'elemento active va al posto di over. */
export function moveId(ids: readonly string[], active: string, over: string): string[] {
  const from = ids.indexOf(active);
  const to = ids.indexOf(over);
  if (from === -1 || to === -1 || from === to) return [...ids];
  const next = [...ids];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved as string);
  return next;
}
