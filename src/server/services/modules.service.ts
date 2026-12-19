import "server-only";

import { cache } from "react";

import { buildModuleTree, type ModuleNode } from "@/lib/modules";
import * as modulesRepository from "@/server/repositories/modules.repository";
import type { ModuleOutput } from "@/server/validation/modules.schema";

/** Albero dei moduli con il numero di video di ciascuno (A-08). */
export const getModuleTree = cache(async (): Promise<ModuleNode[]> => {
  const [rows, counts] = await Promise.all([
    modulesRepository.listModules(),
    modulesRepository.countVideosByModule(),
  ]);
  return buildModuleTree(rows, counts);
});

export type ModuleOutcome<T extends object = object> = modulesRepository.ModuleWriteResult<T>;

/** Nuovo modulo o sottomodulo: il genitore deve essere un modulo principale (due livelli). */
export async function createModule(
  input: ModuleOutput & { parentId: string | null },
): Promise<ModuleOutcome<{ id: string }>> {
  if (input.parentId) {
    const tree = await getModuleTree();
    if (!tree.some((root) => root.id === input.parentId)) {
      const isChild = tree.some((root) => root.children.some((c) => c.id === input.parentId));
      return { ok: false, reason: isChild ? "too_deep" : "not_found" };
    }
  }
  return modulesRepository.createModule(input);
}

export async function updateModule(
  input: ModuleOutput & { moduleId: string },
): Promise<ModuleOutcome> {
  return modulesRepository.updateModule(input);
}

/** Solo un modulo vuoto (A-09): lo controlla anche il database. */
export async function deleteModule(moduleId: string): Promise<ModuleOutcome> {
  return modulesRepository.deleteModule(moduleId);
}

export async function reorderModules(
  parentId: string | null,
  ids: string[],
): Promise<ModuleOutcome> {
  return modulesRepository.reorderModules(parentId, ids);
}
