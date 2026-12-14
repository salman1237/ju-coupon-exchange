import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { api } from "../lib/api";
import { useReducedMotion } from "../hooks/useReducedMotion";
import type { PublicEvent } from "../types/api";

function EventSkeleton() {
  return (
    <div className="animate-pulse rounded-xl border border-neutral-200 bg-white p-5">
      <div className="h-5 w-2/3 rounded bg-neutral-200" />
      <div className="mt-3 h-4 w-full rounded bg-neutral-100" />
      <div className="mt-2 h-4 w-1/3 rounded bg-neutral-100" />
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
    <main className="min-h-screen bg-neutral-50 px-4 py-10 sm:py-16">
      <div className="mx-auto max-w-2xl">
        <h1 className="text-2xl font-bold text-neutral-900 sm:text-3xl">JU Coupon Exchange</h1>
        <p className="mt-2 text-neutral-600">
          Swap your feast coupon with someone from another hall. Pick an event to see who's offering what.
        </p>

        <div className="mt-8 space-y-4">
          {eventsQuery.isLoading && (
            <>
              <EventSkeleton />
              <EventSkeleton />
            </>
          )}

          {eventsQuery.isError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3">
              <p className="text-red-700">Couldn't load events.</p>
              <button
                type="button"
                onClick={() => eventsQuery.refetch()}
                className="mt-2 text-sm font-medium text-red-800 underline"
              >
                Try again
              </button>
            </div>
          )}

          {eventsQuery.data?.length === 0 && (
            <p className="rounded-lg border border-neutral-200 bg-white px-4 py-6 text-center text-neutral-500">
              No active events right now. Check back during the next feast.
            </p>
          )}

          {eventsQuery.data?.map((event, i) => (
            <motion.div
              key={event.id}
              initial={reducedMotion ? undefined : { opacity: 0, y: 12 }}
              animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
              transition={reducedMotion ? undefined : { delay: i * 0.06, duration: 0.25 }}
            >
              <Link
                to={`/events/${event.id}`}
                className="block rounded-xl border border-neutral-200 bg-white p-5 shadow-sm transition hover:border-neutral-300 hover:shadow-md"
              >
                <h2 className="text-lg font-semibold text-neutral-900">{event.name}</h2>
                {event.description && <p className="mt-1 text-sm text-neutral-600">{event.description}</p>}
                {event.feastDate && (
                  <p className="mt-2 text-xs font-medium uppercase tracking-wide text-neutral-400">
                    {new Date(event.feastDate).toLocaleDateString(undefined, {
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })}
                  </p>
                )}
              </Link>
            </motion.div>
          ))}
        </div>
      </div>
    </main>
  );
}
