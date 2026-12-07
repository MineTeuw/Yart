"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, Snowflake } from "lucide-react";
import type { TicketMessage } from "@/lib/types";

type Viewer = "buyer" | "admin";

interface TicketChatProps {
  messages: TicketMessage[];
  viewer: Viewer;
  memberName?: string;
  emptyText?: string;
  className?: string;
}

type ChatRow =
  | { kind: "day"; key: string; label: string }
  | { kind: "system"; key: string; body: string; time: number }
  | {
      kind: "message";
      key: string;
      body: string;
      time: number;
      author: "buyer" | "admin";
      own: boolean;
      grouped: boolean;
      name: string;
    };

const GROUP_WINDOW_MS = 5 * 60_000;

function dayKey(ts: number): string {
  const date = new Date(ts);
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function dayLabel(ts: number): string {
  const date = new Date(ts);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (dayKey(ts) === dayKey(today.getTime())) return "Today";
  if (dayKey(ts) === dayKey(yesterday.getTime())) return "Yesterday";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function timeLabel(ts: number): string {
  return new Date(ts).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

function initials(name?: string): string {
  const clean = (name || "").replace(/[^A-Za-z0-9]/g, "");
  if (clean.length >= 2) return clean.slice(0, 2).toUpperCase();
  if (clean.length === 1) return clean.toUpperCase();
  return "M";
}

function buildRows(messages: TicketMessage[], viewer: Viewer, memberName?: string): ChatRow[] {
  const rows: ChatRow[] = [];
  let lastDay = "";
  let lastAuthor: string = "";
  let lastTime = 0;

  for (const message of messages) {
    const key = dayKey(message.createdAt);
    if (key !== lastDay) {
      rows.push({ kind: "day", key: `day-${key}`, label: dayLabel(message.createdAt) });
      lastDay = key;
      lastAuthor = "";
    }

    if (message.author === "system") {
      rows.push({
        kind: "system",
        key: message.id,
        body: message.body,
        time: message.createdAt,
      });
      lastAuthor = "";
      continue;
    }

    const own = viewer === "buyer" ? message.author === "buyer" : message.author === "admin";
    const grouped = lastAuthor === message.author && message.createdAt - lastTime < GROUP_WINDOW_MS;
    const name =
      message.author === "admin"
        ? viewer === "admin"
          ? "You"
          : "Yart staff"
        : viewer === "buyer"
          ? "You"
          : memberName || "Member";

    rows.push({
      kind: "message",
      key: message.id,
      body: message.body,
      time: message.createdAt,
      author: message.author,
      own,
      grouped,
      name,
    });

    lastAuthor = message.author;
    lastTime = message.createdAt;
  }

  return rows;
}

export default function TicketChat({
  messages,
  viewer,
  memberName,
  emptyText = "No messages yet. Say hello.",
  className,
}: TicketChatProps) {
  const threadRef = useRef<HTMLDivElement | null>(null);
  const [pinned, setPinned] = useState(true);
  const last = messages[messages.length - 1];
  const lastId = last?.id ?? "";
  const lastIsOwn =
    Boolean(last) && (viewer === "buyer" ? last.author === "buyer" : last.author === "admin");

  const onScroll = () => {
    const el = threadRef.current;
    if (!el) return;
    setPinned(el.scrollHeight - el.scrollTop - el.clientHeight < 96);
  };

  useEffect(() => {
    const el = threadRef.current;
    if (!el || (!pinned && !lastIsOwn)) return;
    el.scrollTop = el.scrollHeight;
  }, [lastId, pinned, lastIsOwn, messages.length]);

  const jump = () => {
    const el = threadRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    setPinned(true);
  };

  const rows = buildRows(messages, viewer, memberName);

  return (
    <div className={`chat-surface${className ? ` ${className}` : ""}`}>
      <div className="chat-thread" ref={threadRef} onScroll={onScroll}>
        {rows.length ? (
          rows.map((row) => {
            if (row.kind === "day") {
              return (
                <div className="chat-day" key={row.key}>
                  <span>{row.label}</span>
                </div>
              );
            }

            if (row.kind === "system") {
              return (
                <div className="chat-system" key={row.key}>
                  <Snowflake size={11} />
                  <span>{row.body}</span>
                  <time dateTime={new Date(row.time).toISOString()}>{timeLabel(row.time)}</time>
                </div>
              );
            }

            return (
              <div
                className={`chat-row ${row.own ? "is-own" : "is-other"} is-${row.author}${
                  row.grouped ? " is-grouped" : ""
                }`}
                key={row.key}
              >
                {row.grouped ? (
                  <span className="chat-avatar is-spacer" aria-hidden="true" />
                ) : (
                  <span
                    className={`chat-avatar ${row.author === "admin" ? "is-staff" : "is-member"}`}
                    aria-hidden="true"
                  >
                    {row.author === "admin" ? <Snowflake size={13} /> : initials(memberName)}
                  </span>
                )}
                <div className="chat-stack">
                  {row.grouped ? null : (
                    <div className="chat-meta">
                      <strong>{row.name}</strong>
                      <time dateTime={new Date(row.time).toISOString()}>{timeLabel(row.time)}</time>
                    </div>
                  )}
                  <div
                    className="chat-bubble"
                    title={new Date(row.time).toLocaleString()}
                  >
                    {row.body}
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          <p className="chat-empty">{emptyText}</p>
        )}
      </div>

      {!pinned ? (
        <button type="button" className="chat-jump" onClick={jump}>
          <ChevronDown size={13} /> Jump to latest
        </button>
      ) : null}
    </div>
  );
}
