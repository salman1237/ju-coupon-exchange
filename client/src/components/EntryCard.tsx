import { ArrowRight, Clock, MessageCircle, Phone, Sparkles } from "lucide-react";
import { Card } from "./Card";
import { Button } from "./Button";
import { Badge } from "./Badge";
import { initials, timeAgo, whatsAppLink } from "../lib/entryFormat";
import type { Entry } from "../types/api";

type Props = {
  entry: Entry;
  interactive?: boolean;
  className?: string;
};

export function EntryCard({ entry, interactive, className = "" }: Props) {
  return (
    <Card
      interactive={interactive}
      className={`overflow-hidden p-0 ${entry.status === "sold" ? "opacity-60" : ""} ${
        entry.isPerfectMatch ? "ring-2 ring-emerald-400" : ""
      } ${className}`}
    >
      <div className="p-4">
        {entry.isPerfectMatch && (
          <Badge variant="success" icon={<Sparkles className="h-3 w-3" aria-hidden="true" />} className="mb-2.5">
            Perfect match
          </Badge>
        )}
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-700"
              aria-hidden="true"
            >
              {initials(entry.name)}
            </div>
            <div className="min-w-0">
              <p className="flex items-baseline gap-1 font-semibold text-neutral-900">
                <span className="min-w-0 truncate">{entry.name}</span>
                <span className="shrink-0 font-normal text-neutral-500">· Batch {entry.batch}</span>
              </p>
              <p className="truncate text-sm text-neutral-500">{entry.department.nameEn}</p>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 pl-1 text-xs text-neutral-400">
            <Clock className="h-3 w-3" aria-hidden="true" />
            {timeAgo(entry.createdAt)}
          </span>
        </div>

        <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-start gap-2 rounded-xl bg-neutral-50 p-2.5">
          <div className="min-w-0">
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-neutral-400">Has</p>
            <Badge variant="brand" className="w-full justify-center text-center">
              {entry.hasHall.nameEn}
            </Badge>
          </div>
          <ArrowRight className="mt-5 h-4 w-4 shrink-0 text-neutral-400" aria-hidden="true" />
          <div className="min-w-0">
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-neutral-400">Wants</p>
            {entry.anyHall ? (
              <Badge variant="neutral" className="w-full justify-center">
                Any hall
              </Badge>
            ) : (
              <div className="flex flex-wrap gap-1">
                {entry.wantedHalls.map((h) => (
                  <Badge key={h.id} variant="neutral">
                    {h.nameEn}
                  </Badge>
                ))}
              </div>
            )}
          </div>
        </div>

        {entry.note && <p className="mt-2.5 text-sm italic text-neutral-500">“{entry.note}”</p>}
      </div>
      {entry.status !== "sold" && (
        <div className="flex gap-2 border-t border-neutral-100 bg-neutral-50/60 p-3">
          <Button href={`tel:${entry.phone}`} variant="secondary" size="sm" className="flex-1" icon={<Phone className="h-3.5 w-3.5" aria-hidden="true" />}>
            Call
          </Button>
          <Button
            href={whatsAppLink(entry.phone)}
            target="_blank"
            rel="noreferrer"
            variant="primary"
            size="sm"
            className="flex-1 bg-emerald-600 hover:bg-emerald-700"
            icon={<MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            WhatsApp
          </Button>
        </div>
      )}
    </Card>
  );
}
