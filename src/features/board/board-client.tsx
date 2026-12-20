"use client";

import { useState } from "react";

import type { Board } from "@/server/services/posts.service";

import { Composer } from "./composer";
import { Feed } from "./feed";

type BoardClientProps = {
  board: Pick<Board, "pinned" | "page" | "canPost" | "isStaff" | "choosable">;
  topicId: string | null;
  basePath: string;
  author: { name: string; avatarUrl: string | null };
};

/** Composer ed elenco: dopo un post nuovo l'elenco riparte dalla prima pagina. */
export function BoardClient({ board, topicId, basePath, author }: BoardClientProps) {
  const [version, setVersion] = useState(0);
  const topics = board.choosable.map(({ id, name, color }) => ({ id, name, color }));
  return (
    <>
      {board.canPost ? (
        <Composer
          key={topicId ?? "tutti"}
          topics={topics}
          defaultTopicId={topicId}
          author={author}
          onPosted={() => setVersion((v) => v + 1)}
        />
      ) : null}
      <Feed
        key={`${topicId ?? "tutti"}-${version}`}
        pinned={board.pinned}
        page={board.page}
        topicId={topicId}
        basePath={basePath}
        isStaff={board.isStaff}
        canPost={board.canPost}
        topics={topics}
        viewer={author}
      />
    </>
  );
}
