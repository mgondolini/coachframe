import "server-only";

import { type FeedCursor, findTopicBySlug, nextCursor, topicSlug } from "@/lib/board";
import { FEED_PAGE_SIZE } from "@/lib/constants";
import * as avatarsRepository from "@/server/repositories/avatars.repository";
import * as postsRepository from "@/server/repositories/posts.repository";
import * as topicsRepository from "@/server/repositories/topics.repository";
import type { CurrentUser } from "@/server/services/auth.service";

/**
 * Bacheca (B-01…B-07, S-04): post fissati in cima, poi 10 alla volta dal più recente.
 * Chi legge cosa lo decide la RLS; qui si aggiungono temi, autori e permessi delle azioni.
 */

export type BoardTopic = {
  id: string;
  name: string;
  color: string;
  slug: string;
  archived: boolean;
  posts: number;
};

export type FeedPost = {
  id: string;
  body: string;
  createdAt: string;
  editedAt: string | null;
  pinned: boolean;
  author: { name: string; avatarUrl: string | null; isStaff: boolean };
  topics: { id: string; name: string; color: string }[];
  /** Post di chi guarda: lo può modificare ed eliminare. */
  mine: boolean;
};

export type FeedPage = { posts: FeedPost[]; cursor: FeedCursor | null };

export type Board = {
  /** Filtri: temi attivi e archiviati che hanno ancora post (A-12). */
  filters: BoardTopic[];
  /** Temi tra cui scegliere per un post nuovo: solo quelli attivi. */
  choosable: BoardTopic[];
  /** Tutti i temi, anche archiviati: servono per modificare i post che li hanno. */
  allTopics: BoardTopic[];
  selected: BoardTopic | null;
  pinned: FeedPost[];
  page: FeedPage;
  canPost: boolean;
  isStaff: boolean;
  readUntil: string | null;
};

async function toFeedPosts(
  rows: postsRepository.PostRow[],
  topics: Map<string, BoardTopic>,
  userId: string,
): Promise<FeedPost[]> {
  const avatarUrls = await avatarsRepository.createSignedAvatarUrls(
    rows.flatMap((row) => (row.authorAvatarPath ? [row.authorAvatarPath] : [])),
  );
  return rows.map((row) => ({
    id: row.id,
    body: row.body,
    createdAt: row.createdAt,
    editedAt: row.editedAt,
    pinned: row.pinnedAt !== null,
    author: {
      name: `${row.authorFirstName ?? ""} ${row.authorLastName ?? ""}`.trim(),
      avatarUrl: row.authorAvatarPath ? (avatarUrls.get(row.authorAvatarPath) ?? null) : null,
      isStaff: row.authorIsStaff,
    },
    topics: row.topicIds.flatMap((id) => {
      const topic = topics.get(id);
      return topic ? [{ id: topic.id, name: topic.name, color: topic.color }] : [];
    }),
    mine: row.authorId === userId,
  }));
}

async function boardTopics(): Promise<BoardTopic[]> {
  const [rows, counts] = await Promise.all([
    topicsRepository.listAllTopics(),
    topicsRepository.postCounts(),
  ]);
  return rows.map(({ id, name, color, archived }) => ({
    id,
    name,
    color,
    archived,
    slug: topicSlug(name),
    posts: counts.get(id) ?? 0,
  }));
}

export async function getBoard(user: CurrentUser, slug: string | undefined): Promise<Board> {
  const [topics, access] = await Promise.all([boardTopics(), postsRepository.getBoardAccess()]);
  const filters = topics.filter((topic) => !topic.archived || topic.posts > 0);
  const selected = findTopicBySlug(filters, slug) ?? null;
  const byId = new Map(topics.map((topic) => [topic.id, topic]));

  const [pinnedRows, pageRows] = access.canRead
    ? await Promise.all([
        postsRepository.listFeedPosts({ topicId: selected?.id ?? null, pinned: true, limit: 50 }),
        postsRepository.listFeedPosts({
          topicId: selected?.id ?? null,
          pinned: false,
          limit: FEED_PAGE_SIZE,
        }),
      ])
    : [[], []];

  const [pinned, posts] = await Promise.all([
    toFeedPosts(pinnedRows, byId, user.id),
    toFeedPosts(pageRows, byId, user.id),
  ]);

  return {
    filters,
    choosable: topics.filter((topic) => !topic.archived),
    allTopics: topics,
    selected,
    pinned,
    page: { posts, cursor: nextCursor(posts, FEED_PAGE_SIZE) },
    canPost: access.canPost,
    isStaff: user.role !== "client",
    readUntil: access.readUntil,
  };
}

/** Pagina successiva (B-03): i post più vecchi del cursore. */
export async function loadFeedPage(
  user: CurrentUser,
  input: { topicId: string | null; cursor: FeedCursor; limit: number },
): Promise<FeedPage> {
  const [topics, rows] = await Promise.all([
    boardTopics(),
    postsRepository.listFeedPosts({
      topicId: input.topicId,
      pinned: false,
      before: input.cursor,
      limit: input.limit,
    }),
  ]);
  const posts = await toFeedPosts(rows, new Map(topics.map((t) => [t.id, t])), user.id);
  return { posts, cursor: nextCursor(posts, input.limit) };
}

export const createPost = postsRepository.createPost;
export const updatePost = postsRepository.updatePost;
export const deletePost = postsRepository.deletePost;
export const setPostPinned = postsRepository.setPostPinned;
export const setPostTopics = postsRepository.setPostTopics;
