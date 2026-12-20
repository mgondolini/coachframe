"use client";

import { ArrowLeft, Check, Flag } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useErrorText } from "@/i18n/use-error-text";
import { resolveChatReportAction } from "@/server/actions/chat.actions";
import type { ChatReport } from "@/server/services/chat.service";

import { notifyChatChanged } from "./chat-events";

/**
 * Segnalazioni (C-06): chi segnala, la chat, i membri e il motivo. Mai i messaggi:
 * le chat dirette restano private anche per lo staff.
 */
export function ChatReports({ reports }: { reports: ChatReport[] }) {
  const t = useTranslations("chat.reports");
  const open = reports.filter((report) => report.resolvedAt === null);
  const resolved = reports.filter((report) => report.resolvedAt !== null);

  return (
    <section aria-labelledby="chat-reports-title" className="flex min-h-0 flex-1 flex-col">
      <header className="flex items-center gap-2 border-b border-border px-4 py-3">
        <Button asChild variant="ghost" size="icon" className="size-11 shrink-0 lg:hidden">
          <Link href="/admin/chat" aria-label={t("back")}>
            <ArrowLeft aria-hidden className="size-5" />
          </Link>
        </Button>
        <div className="min-w-0">
          <h2 id="chat-reports-title" className="text-lg font-semibold">
            {t("title")}
          </h2>
          <p className="text-sm text-muted-foreground">{t("description")}</p>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {reports.length === 0 ? (
          <div className="m-auto flex max-w-sm flex-col items-center gap-3 py-10 text-center">
            <span className="flex size-14 items-center justify-center rounded-full bg-secondary text-brand">
              <Flag aria-hidden className="size-7" />
            </span>
            <p className="text-lg font-semibold">{t("emptyTitle")}</p>
            <p className="text-base text-muted-foreground">{t("emptyDescription")}</p>
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            <ReportGroup title={t("open", { count: open.length })} reports={open} />
            {resolved.length > 0 ? <ReportGroup title={t("resolved")} reports={resolved} /> : null}
          </div>
        )}
      </div>
    </section>
  );
}

function ReportGroup({ title, reports }: { title: string; reports: ChatReport[] }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold text-muted-foreground">{title}</h3>
      <ul className="flex flex-col gap-2">
        {reports.map((report) => (
          <li key={report.id}>
            <ReportCard report={report} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function ReportCard({ report }: { report: ChatReport }) {
  const t = useTranslations("chat.reports");
  const tc = useTranslations("chat");
  const format = useFormatter();
  const errorText = useErrorText();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const chatLabel =
    report.conversationType === "group" || report.conversationType === "announcements"
      ? (report.conversationTitle ?? "")
      : report.conversationType === "coach"
        ? t("typeCoach")
        : t("typeDirect");
  const members = report.members.map((member) => member.name).join(", ");

  function resolve() {
    startTransition(async () => {
      const result = await resolveChatReportAction(report.id);
      if (!result.ok) {
        toast.error(errorText(result.error) ?? "");
        return;
      }
      toast.success(t("resolvedDone"));
      notifyChatChanged();
      router.refresh();
    });
  }

  return (
    <article className="flex flex-col gap-2 rounded-[20px] border border-border bg-card p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-semibold">
          {t("reporter", { name: report.reporterName ?? tc("deletedAccount") })}
        </p>
        <time
          dateTime={report.createdAt}
          suppressHydrationWarning
          className="text-sm text-muted-foreground"
        >
          {format.dateTime(new Date(report.createdAt), "dateTime")}
        </time>
      </div>
      <p className="text-sm">{t("chat", { chat: chatLabel })}</p>
      <p className="text-sm text-muted-foreground">
        {members ? t("members", { members }) : t("noMembers")}
      </p>
      <p className="text-sm">
        {report.reason ? t("reason", { reason: report.reason }) : t("noReason")}
      </p>
      {report.resolvedAt === null ? (
        <Button
          type="button"
          variant="outline"
          onClick={resolve}
          disabled={pending}
          className="min-h-11 self-start rounded-[14px]"
        >
          <Check aria-hidden className="size-4" />
          {t("resolve")}
        </Button>
      ) : (
        <p className="text-sm text-muted-foreground">
          {t("resolvedAt", { date: format.dateTime(new Date(report.resolvedAt), "dayMonth") })}
        </p>
      )}
    </article>
  );
}
