import "server-only";

import * as topicsRepository from "@/server/repositories/topics.repository";
import type { TopicOutput } from "@/server/validation/topics.schema";

/** Temi della bacheca per l'admin (A-11, A-12): tutti, con il numero di post. */

export type AdminTopic = {
  id: string;
  name: string;
  color: string;
  archived: boolean;
  posts: number;
};

export async function listAdminTopics(): Promise<AdminTopic[]> {
  const [rows, counts] = await Promise.all([
    topicsRepository.listAllTopics(),
    topicsRepository.postCounts(),
  ]);
  return rows.map(({ id, name, color, archived }) => ({
    id,
    name,
    color,
    archived,
    posts: counts.get(id) ?? 0,
  }));
}

export function createTopic(input: TopicOutput) {
  return topicsRepository.createTopic(input);
}

export function updateTopic(topicId: string, input: TopicOutput) {
  return topicsRepository.updateTopic(topicId, input);
}

export function setTopicArchived(topicId: string, archived: boolean) {
  return topicsRepository.updateTopic(topicId, { archived });
}

export function reorderTopics(ids: string[]) {
  return topicsRepository.reorderTopics(ids);
}
