import "server-only";

import { cache } from "react";

import { buildClientModules, type ClientModulesOverview } from "@/lib/client-progress";
import {
  buildModuleContents,
  type LibraryTopic,
  type ModuleContents,
  submoduleAnchors,
} from "@/lib/client-videos";
import { buildModuleTree, type ModuleNode } from "@/lib/modules";
import * as modulesRepository from "@/server/repositories/modules.repository";
import * as topicsRepository from "@/server/repositories/topics.repository";
import * as videosRepository from "@/server/repositories/videos.repository";
import { getClientLibrary } from "@/server/services/videos.service";
import type { ModuleOutput } from "@/server/validation/modules.schema";

/** Albero dei moduli con il numero di video di ciascuno (A-08). */
export const getModuleTree = cache(async (): Promise<ModuleNode[]> => {
  const [rows, counts] = await Promise.all([
    modulesRepository.listModules(),
    modulesRepository.countVideosByModule(),
  ]);
  return buildModuleTree(rows, counts);
});

/** Temi attivi, da scegliere per un modulo principale. */
export async function getModuleTopicChoices(): Promise<
  { id: string; name: string; color: string }[]
> {
  const topics = await topicsRepository.listAllTopics();
  return topics
    .filter((topic) => !topic.archived)
    .map(({ id, name, color }) => ({ id, name, color }));
}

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

// ---------------------------------------------------------------------------
// Moduli e avanzamento di un cliente (A-06, A-07)
// ---------------------------------------------------------------------------

export async function getClientModules(clientId: string): Promise<ClientModulesOverview> {
  const [tree, videos, access, views] = await Promise.all([
    getModuleTree(),
    videosRepository.listVideosForProgress(),
    modulesRepository.listModuleAccess(clientId),
    videosRepository.listClientViews(clientId),
  ]);
  return buildClientModules(tree, videos, access, views);
}

export type ModuleAccessOutcome = modulesRepository.ModuleAccessResult;

/** Interruttore Sbloccato/Bloccato: il database scrive anche lo storico (ST-02). */
export async function setModuleAccess(input: {
  clientId: string;
  moduleId: string;
  unlocked: boolean;
}): Promise<ModuleAccessOutcome> {
  return modulesRepository.setModuleAccess(input);
}

export async function unlockAllModules(clientId: string): Promise<ModuleAccessOutcome> {
  return modulesRepository.unlockAllModules(clientId);
}

export const listClientProgress = modulesRepository.listClientProgress;

// ---------------------------------------------------------------------------
// Area cliente: pagina di un modulo (V-02, V-03).
// ---------------------------------------------------------------------------

export type ClientModulePage =
  | { kind: "locked"; id: string; title: string; description: string; topic: LibraryTopic | null }
  /** Indirizzo di un sottomodulo: si apre la sua sezione nella pagina del modulo. */
  | { kind: "submodule"; rootId: string; anchor: string }
  | ({
      kind: "open";
      id: string;
      title: string;
      description: string;
      topic: LibraryTopic | null;
    } & ModuleContents);

/**
 * Modulo principale con video diretti, sottomoduli e video in ordine, più l'avanzamento
 * del cliente: un solo caricamento, già filtrato dalla RLS. null se il modulo non c'è.
 */
export async function getClientModulePage(moduleId: string): Promise<ClientModulePage | null> {
  const library = await getClientLibrary();
  const root = library.tree.find(
    (node) => node.id === moduleId || node.children.some((child) => child.id === moduleId),
  );
  const entry = root && library.modules.find((item) => item.id === root.id);
  if (!root || !entry) return null;
  if (!entry.open) {
    return {
      kind: "locked",
      id: entry.id,
      title: entry.title,
      description: entry.description,
      topic: entry.topic,
    };
  }
  if (root.id !== moduleId) {
    return {
      kind: "submodule",
      rootId: root.id,
      anchor: submoduleAnchors(root.children).get(moduleId) ?? "",
    };
  }
  return {
    kind: "open",
    id: entry.id,
    title: entry.title,
    description: entry.description,
    topic: entry.topic,
    ...buildModuleContents(root, root.children, library.videos),
  };
}
