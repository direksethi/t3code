import {
  contextBreakdownRows,
  type ContextBreakdownRow,
} from "@t3tools/client-runtime/state/thread-context-usage";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import { ThreadContextUsageError } from "@t3tools/contracts/threadContextUsage";
import * as Schema from "effect/Schema";
import { T, useGT, useMessages } from "gt-react";
import { ChevronDownIcon } from "lucide-react";

import { useFormattingLocale } from "../../i18n/I18nProvider";
import { formatContextWindowTokens } from "../../lib/contextWindow";
import { useEnvironmentQuery } from "../../state/query";
import { threadContextUsageEnvironment } from "../../state/threadContextUsage";
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "../ui/collapsible";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../ui/tooltip";

const isContextUsageError = Schema.is(ThreadContextUsageError);

/** Mounted only while the Context row is open, so a closed row asks the agent nothing. */
export function ThreadContextBreakdown({ threadRef }: { readonly threadRef: ScopedThreadRef }) {
  const { data, failure } = useEnvironmentQuery(
    threadContextUsageEnvironment.breakdown({
      environmentId: threadRef.environmentId,
      input: { threadId: threadRef.threadId },
    }),
  );
  if (data === null) {
    return (
      <p className="px-2.5 py-1 text-muted-foreground" role="status">
        {failure === null ? (
          <T>Loading breakdown</T>
        ) : isContextUsageError(failure) && failure.reason === "session-stopped" ? (
          <T>Send a message to see the breakdown</T>
        ) : (
          <T>Breakdown unavailable</T>
        )}
      </p>
    );
  }
  const { window, deferred } = contextBreakdownRows(data);
  return (
    <div className="max-h-80 overflow-y-auto pb-0.5">
      {window.map((row) => (
        <BreakdownRow key={row.id} row={row} />
      ))}
      {deferred.length > 0 ? (
        <>
          <p className="flex h-6 items-center px-2.5 text-2xs text-muted-foreground">
            <T>Not loaded</T>
          </p>
          {deferred.map((row) => (
            <BreakdownRow key={row.id} row={row} />
          ))}
        </>
      ) : null}
    </div>
  );
}

function BreakdownRow({ row }: { readonly row: ContextBreakdownRow }) {
  const gt = useGT();
  const m = useMessages();
  const locale = useFormattingLocale();
  const content = (
    <>
      <span className="min-w-0 truncate text-muted-foreground group-hover/context-row:text-foreground">
        {m(row.label)}
      </span>
      {row.items.length > 0 ? (
        <ChevronDownIcon
          aria-hidden
          className="size-3 shrink-0 -rotate-90 text-muted-foreground transition-transform group-aria-expanded/context-row:rotate-0 motion-reduce:transition-none rtl:group-aria-[expanded=false]/context-row:rotate-90"
        />
      ) : null}
      <span className="ms-auto shrink-0 text-foreground/80 tabular-nums">
        {formatContextWindowTokens(row.tokens, locale)}
      </span>
      {row.percentage !== null ? (
        <span className="w-10 shrink-0 text-end text-muted-foreground tabular-nums">
          {formatShare(row.percentage, locale)}
        </span>
      ) : null}
    </>
  );
  const rowClass = "flex h-6 w-full items-center gap-1.5 rounded-lg ps-4.5 pe-2.5 text-start";
  if (row.items.length === 0) return <div className={rowClass}>{content}</div>;
  return (
    <Collapsible>
      <CollapsibleTrigger
        className={`${rowClass} group/context-row outline-none hover:bg-black/[0.035] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring dark:hover:bg-white/[0.08]`}
      >
        {content}
      </CollapsibleTrigger>
      <CollapsiblePanel>
        <ul className="ps-7 pe-2.5">
          {row.items.map((item) => (
            <li key={item.name} className="flex h-5.5 items-center gap-1.5 text-muted-foreground">
              <Tooltip>
                <TooltipTrigger render={<span className="min-w-0 truncate" />}>
                  {item.count === undefined
                    ? item.name
                    : gt`${{ name: item.name }} (${{ count: item.count }})`}
                </TooltipTrigger>
                <TooltipPopup side="left">{item.name}</TooltipPopup>
              </Tooltip>
              <span className="ms-auto shrink-0 tabular-nums">
                {formatContextWindowTokens(item.tokens, locale)}
              </span>
            </li>
          ))}
        </ul>
      </CollapsiblePanel>
    </Collapsible>
  );
}

function formatShare(percentage: number, locale: string | undefined): string {
  const format = new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: percentage < 10 ? 1 : 0,
  });
  return percentage < 0.1 ? `<${format.format(0.001)}` : format.format(percentage / 100);
}
