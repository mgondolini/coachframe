import "server-only";

import { type FeedCursor, findTopicBySlug, nextCursor, topicSlug } from "@/lib/board";
import {
  COMMENTS_PREVIEW,
  FEED_PAGE_SIZE,
  POST_IMAGE_EXTENSIONS,
  type PostImageType,
} from "@/lib/constants";
import type { Mention } from "@/lib/mentions";
import { type PostDoc, storedPostDoc } from "@/lib/post-doc";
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

export type BoardAuthor = { name: string; avatarUrl: string | null; isStaff: boolean };

export type FeedComment = {
  id: string;
  postId: string;
  parentId: string | null;
  /** Per menzionare chi ha scritto quando gli si risponde. */
  authorId: string;
  body: string;
  createdAt: string;
  editedAt: string | null;
  author: BoardAuthor;
  mentions: Mention[];
  likeCount: number;
  liked: boolean;
  /** Commento di chi guarda: lo può modificare ed eliminare. */
  mine: boolean;
};

export type PostImage = { path: string; url: string };

export type FeedPost = {
  id: string;
  body: string;
  /** Testo formattato; null per i post scritti prima dell'editor (si mostra body). */
  doc: PostDoc | null;
  /** Foto nell'ordine scelto, con i link firmati. */
  images: PostImage[];
  createdAt: string;
  editedAt: string | null;
  pinned: boolean;
  author: BoardAuthor;
  topics: { id: string; name: string; color: string }[];
  mentions: Mention[];
  likeCount: number;
  liked: boolean;
  commentCount: number;
  /** Commenti già caricati: gli ultimi nell'elenco, tutti nella pagina del post. */
  comments: FeedComment[];
  /** Quando sono stati contati i commenti: quelli arrivati dopo si aggiungono al conteggio. */
  commentsAsOf: string;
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
  canRead: boolean;
  isStaff: boolean;
  readUntil: string | null;
};

type AuthorFields = {
  authorFirstName: string | null;
  authorLastName: string | null;
  authorAvatarPath: string | null;
  authorIsStaff?: boolean;
};

function authorName(row: AuthorFields): string {
  return `${row.authorFirstName ?? ""} ${row.authorLastName ?? ""}`.trim();
}

async function avatarUrlsFor(rows: AuthorFields[]): Promise<Map<string, string>> {
  return avatarsRepository.createSignedAvatarUrls([
    ...new Set(rows.flatMap((row) => (row.authorAvatarPath ? [row.authorAvatarPath] : []))),
  ]);
}

function toAuthor(row: AuthorFields, avatarUrls: Map<string, string>): BoardAuthor {
  return {
    name: authorName(row),
    avatarUrl: row.authorAvatarPath ? (avatarUrls.get(row.authorAvatarPath) ?? null) : null,
    isStaff: row.authorIsStaff ?? false,
  };
}

async function toFeedComments(
  rows: postsRepository.CommentRow[],
  userId: string,
): Promise<FeedComment[]> {
  const avatarUrls = await avatarUrlsFor(rows);
  return rows.map((row) => ({
    id: row.id,
    postId: row.postId,
    parentId: row.parentId,
    authorId: row.authorId,
    body: row.body,
    createdAt: row.createdAt,
    editedAt: row.editedAt,
    author: toAuthor(row, avatarUrls),
    mentions: row.mentioned,
    likeCount: row.likeCount,
    liked: row.liked,
    mine: row.authorId === userId,
  }));
}

/**
 * Post per l'elenco, con i commenti: gli ultimi COMMENTS_PREVIEW per post (con le risposte),
 * o tutti con allComments.
 */
async function toFeedPosts(
  rows: postsRepository.PostRow[],
  topics: Map<string, BoardTopic>,
  userId: string,
  options: { allComments?: boolean; withComments?: boolean } = {},
): Promise<FeedPost[]> {
  const withComments = options.withComments ?? true;
  const commentRows =
    withComments && rows.some((row) => row.commentCount > 0)
      ? await postsRepository.listComments({
          postIds: rows.filter((row) => row.commentCount > 0).map((row) => row.id),
          topLimit: options.allComments ? undefined : COMMENTS_PREVIEW,
        })
      : [];
  const commentsAsOf = new Date().toISOString();
  const [avatarUrls, comments, imageUrls] = await Promise.all([
    avatarUrlsFor(rows),
    toFeedComments(commentRows, userId),
    postsRepository.createPostImageUrls(rows.flatMap((row) => row.imagePaths)),
  ]);
  return rows.map((row) => ({
    id: row.id,
    body: row.body,
    doc: storedPostDoc(row.bodyDoc),
    images: row.imagePaths.flatMap((path) => {
      const url = imageUrls.get(path);
      return url ? [{ path, url }] : [];
    }),
    createdAt: row.createdAt,
    editedAt: row.editedAt,
    pinned: row.pinnedAt !== null,
    author: toAuthor(row, avatarUrls),
    topics: row.topicIds.flatMap((id) => {
      const topic = topics.get(id);
      return topic ? [{ id: topic.id, name: topic.name, color: topic.color }] : [];
    }),
    mentions: row.mentioned,
    likeCount: row.likeCount,
    liked: row.liked,
    commentCount: row.commentCount,
    comments: comments.filter((comment) => comment.postId === row.id),
    commentsAsOf,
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
    canRead: access.canRead,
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
  const posts = await toFeedPosts(rows, topicMap(topics), user.id);
  return { posts, cursor: nextCursor(posts, input.limit) };
}

function topicMap(topics: BoardTopic[]): Map<string, BoardTopic> {
  return new Map(topics.map((topic) => [topic.id, topic]));
}

/** Un post solo, con tutti i commenti: la pagina del post (link delle notifiche). */
export async function getPostPage(user: CurrentUser, postId: string) {
  const [topics, access, row] = await Promise.all([
    boardTopics(),
    postsRepository.getBoardAccess(),
    postsRepository.getPost(postId),
  ]);
  const [post] = row
    ? await toFeedPosts([row], topicMap(topics), user.id, { allComments: true })
    : [];
  return {
    post: post ?? null,
    canPost: access.canPost,
    isStaff: user.role !== "client",
    topics: topics.filter((topic) => !topic.archived),
  };
}

/** Un post arrivato in tempo reale, con i suoi commenti come nell'elenco. */
export async function loadPost(user: CurrentUser, postId: string): Promise<FeedPost | null> {
  const [topics, row] = await Promise.all([boardTopics(), postsRepository.getPost(postId)]);
  if (!row) return null;
  const [post] = await toFeedPosts([row], topicMap(topics), user.id);
  return post ?? null;
}

/** Tutti i commenti di un post ("Mostra tutti i commenti"), con l'ora della lettura. */
export async function loadComments(
  user: CurrentUser,
  postId: string,
): Promise<{ comments: FeedComment[]; asOf: string }> {
  const asOf = new Date().toISOString();
  const rows = await postsRepository.listComments({ postIds: [postId] });
  return { comments: await toFeedComments(rows, user.id), asOf };
}

/** Un commento arrivato in tempo reale, o appena scritto. */
export async function loadComment(
  user: CurrentUser,
  commentId: string,
): Promise<FeedComment | null> {
  const [comment] = await toFeedComments(
    await postsRepository.listComments({ commentId }),
    user.id,
  );
  return comment ?? null;
}

export type MentionCandidate = {
  id: string;
  name: string;
  avatarUrl: string | null;
  isStaff: boolean;
};

/** Elenco che si apre scrivendo @ (B-05). */
export async function searchMentions(query: string): Promise<MentionCandidate[]> {
  const rows = await postsRepository.listMentionCandidates(query);
  const avatarUrls = await avatarsRepository.createSignedAvatarUrls(
    rows.flatMap((row) => (row.avatarPath ? [row.avatarPath] : [])),
  );
  return rows.map((row) => ({
    id: row.id,
    name: `${row.firstName} ${row.lastName}`.trim(),
    avatarUrl: row.avatarPath ? (avatarUrls.get(row.avatarPath) ?? null) : null,
    isStaff: row.isStaff,
  }));
}

export type MyMention = {
  id: string;
  postId: string;
  commentId: string | null;
  createdAt: string;
  author: BoardAuthor;
};

/** "Ti hanno menzionato" (B-05): le ultime menzioni di chi guarda. */
export async function getMyMentions(limit = 5): Promise<MyMention[]> {
  const rows = await postsRepository.listMyMentions(limit);
  const avatarUrls = await avatarUrlsFor(rows);
  return rows.map((row) => ({
    id: row.id,
    postId: row.postId,
    commentId: row.commentId,
    createdAt: row.createdAt,
    author: toAuthor(row, avatarUrls),
  }));
}

export const createPost = postsRepository.createPost;

/** Modifica del proprio post: le foto tolte se ne vanno anche dallo storage. */
export async function updatePost(
  postId: string,
  input: postsRepository.PostWrite,
): Promise<postsRepository.PostWriteResult> {
  const before = await postsRepository.getPost(postId);
  const result = await postsRepository.updatePost(postId, input);
  if (result.ok && before) {
    await postsRepository.removePostImages(
      before.imagePaths.filter((path) => !input.imagePaths.includes(path)),
    );
  }
  return result;
}

/** Link per caricare una foto nella propria cartella: <utente>/<id>.<estensione>. */
export async function createPostImageUpload(
  user: CurrentUser,
  type: PostImageType,
): Promise<{ ok: true; path: string; signedUrl: string } | { ok: false }> {
  const path = `${user.id}/${crypto.randomUUID()}.${POST_IMAGE_EXTENSIONS[type]}`;
  const upload = await postsRepository.createPostImageUpload(path);
  return upload.ok ? { ok: true, path, signedUrl: upload.signedUrl } : { ok: false };
}

/** Foto caricate e poi tolte prima di pubblicare: solo dalla propria cartella. */
export async function discardPostImages(user: CurrentUser, paths: string[]): Promise<void> {
  await postsRepository.removePostImages(paths.filter((path) => path.startsWith(`${user.id}/`)));
}
export const deletePost = postsRepository.deletePost;
export const setPostPinned = postsRepository.setPostPinned;
export const setPostTopics = postsRepository.setPostTopics;
export const createComment = postsRepository.createComment;
export const updateComment = postsRepository.updateComment;
export const deleteComment = postsRepository.deleteComment;
export const setLiked = postsRepository.setLiked;
