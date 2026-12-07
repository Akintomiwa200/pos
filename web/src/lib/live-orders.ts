"use client";

import { useEffect, useState } from "react";
import { listDocs, type DocKind, type TradeDoc } from "./hq-ops";

export type LiveOrdersEvent = {
  type: "snapshot";
  docs: TradeDoc[];
  at: string;
};

/** Real-time purchase documents (orders, invoices, returns) via SSE `/api/orders/stream`. */
export function useLiveOrders(kind?: DocKind | DocKind[]) {
  const [docs, setDocs] = useState<TradeDoc[]>([]);
  const [live, setLive] = useState(false);
  const [ready, setReady] = useState(false);

  const kinds = kind === undefined ? null : Array.isArray(kind) ? kind : [kind];
  const kindKey = kinds ? kinds.join(",") : "*";

  useEffect(() => {
    let cancelled = false;
    const activeKinds = kindKey === "*" ? null : (kindKey.split(",") as DocKind[]);
    const source = new EventSource("/api/orders/stream");

    source.onopen = () => {
      if (!cancelled) setLive(true);
    };
    source.onerror = () => {
      if (!cancelled) setLive(false);
    };
    source.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data) as LiveOrdersEvent;
        if (cancelled || payload.type !== "snapshot") return;
        setDocs(
          activeKinds
            ? payload.docs.filter((doc) => activeKinds.includes(doc.kind))
            : payload.docs,
        );
        setReady(true);
      } catch {
        // ignore malformed frames
      }
    };

    void Promise.all(
      (activeKinds ?? ["purchase-order"]).map((entry) =>
        listDocs(entry).catch(() => [] as TradeDoc[]),
      ),
    )
      .then((groups) => {
        if (cancelled) return;
        setDocs(groups.flat());
        setReady(true);
      })
      .catch(() => {
        if (!cancelled) setReady(true);
      });

    return () => {
      cancelled = true;
      source.close();
    };
  }, [kindKey]);

  return { docs, live, ready, setDocs };
}

/** Real-time single purchase document, matched from the SSE stream by id. */
export function useLiveOrder(orderId: string, kind?: DocKind) {
  const { docs, live, ready } = useLiveOrders(kind);
  const doc = docs.find((row) => row.id === orderId) ?? null;
  return { doc, live, ready };
}