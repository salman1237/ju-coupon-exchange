import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { ArrowRight, Calendar, PartyPopper, RefreshCw } from "lucide-react";
import { api } from "../lib/api";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { Card } from "../components/Card";
import { Button } from "../components/Button";
import { Skeleton } from "../components/Skeleton";
import { PageTransition } from "../components/PageTransition";
import type { PublicEvent } from "../types/api";

function EventSkeleton() {
  return (
    <div className="rounded-2xl border border-neutral-200/70 bg-white p-5 shadow-card">
      <Skeleton className="h-5 w-2/3" />
      <Skeleton className="mt-3 h-4 w-full" />
      <Skeleton className="mt-2 h-4 w-1/3" />
    </div>
  );
}

export default function Home() {
  const reducedMotion = useReducedMotion();
  const eventsQuery = useQuery({
    queryKey: ["public-events"],
    queryFn: () => api.get<PublicEvent[]>("/events"),
  });

  return (
    <PageTransition>
      <main className="min-h-screen px-4 pb-16 pt-14 sm:pt-20">
        <div className="relative mx-auto max-w-2xl">
          <div className="pointer-events-none absolute inset-x-0 -top-10 -z-10 h-64 bg-hero-radial" aria-hidden="true" />

          <div className="flex flex-col items-start gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-brand-700">
              <PartyPopper className="h-3.5 w-3.5" aria-hidden="true" />
              JU Coupon Exchange
            </span>
            <h1 className="text-3xl font-bold tracking-tight text-neutral-900 sm:text-4xl">
              Swap your feast coupon with the right hall
            </h1>
            <p className="max-w-lg text-neutral-600">
              Got a coupon for a hall you don't eat at? Post it, find someone who wants to swap, and connect directly —
              no account needed.
            </p>
          </div>

          <div className="mt-10 space-y-4">
            {eventsQuery.isLoading && (
              <>
                <EventSkeleton />
                <EventSkeleton />
              </>
            )}

            {eventsQuery.isError && (
              <Card className="px-4 py-5">
                <p className="text-red-700">Couldn't load events.</p>
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
                  onClick={() => eventsQuery.refetch()}
                  className="mt-2 -ml-2"
                >
                  Try again
                </Button>
              </Card>
            )}

            {eventsQuery.data?.length === 0 && (
              <Card className="px-6 py-10 text-center">
                <PartyPopper className="mx-auto h-8 w-8 text-neutral-300" aria-hidden="true" />
                <p className="mt-3 text-neutral-500">No active events right now. Check back during the next feast.</p>
              </Card>
            )}

            {eventsQuery.data?.map((event, i) => (
              <motion.div
                key={event.id}
                initial={reducedMotion ? undefined : { opacity: 0, y: 12 }}
                animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                transition={reducedMotion ? undefined : { delay: i * 0.06, duration: 0.25 }}
              >
                <Link to={`/events/${event.id}`} className="group block focus-visible:outline-none">
                  <Card interactive className="p-5 focus-visible:ring-2 focus-visible:ring-brand-500">
                    <h2 className="font-bn text-lg font-semibold text-neutral-900">{event.name}</h2>
                    {event.description && <p className="mt-1 text-sm text-neutral-600">{event.description}</p>}
                    <div className="mt-3 flex items-center justify-between">
                      {event.feastDate ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-neutral-400">
                          <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                          {new Date(event.feastDate).toLocaleDateString(undefined, {
                            year: "numeric",
                            month: "long",
                            day: "numeric",
                          })}
                        </span>
                      ) : (
                        <span />
                      )}
                      <span className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 transition group-hover:gap-1.5">
                        View board
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </span>
                    </div>
                  </Card>
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </main>
    </PageTransition>
  );
}
