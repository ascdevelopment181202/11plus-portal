"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { stampUK } from "@/lib/dates";
import type { FamilyMessage } from "@/lib/messages";
import { markMessageOpened } from "./actions";

/** Messages from the tutor, newest first. Opening one records that it has been read. */
export function MessageList({ messages, showNames }: { messages: FamilyMessage[]; showNames: boolean }) {
  const [open, setOpen] = useState<string | null>(null);
  const [read, setRead] = useState<Set<string>>(new Set());

  function toggle(message: FamilyMessage) {
    setOpen(open === message.id ? null : message.id);
    if (message.unread && !read.has(message.id)) {
      setRead(new Set(read).add(message.id));
      void markMessageOpened(message.id);
    }
  }

  return (
    <ul className="flex flex-col gap-2 p-2">
      {messages.map((message) => {
        const unread = message.unread && !read.has(message.id);
        const isOpen = open === message.id;
        return (
          <li key={message.id} className="min-w-0 rounded-(--radius-card) bg-white/55">
            <h3>
              <button type="button" onClick={() => toggle(message)} aria-expanded={isOpen} aria-controls={`message-${message.id}`} className="flex w-full items-center gap-3 rounded-(--radius-card) p-4 text-left">
                <span aria-hidden="true" className={`size-2.5 shrink-0 rounded-full ${unread ? "bg-pen" : "bg-transparent"}`} />
                <span className="min-w-0 flex-1">
                  <span className={`block text-[1.05rem] leading-snug ${unread ? "font-extrabold" : "font-semibold"}`}>
                    {message.subject}
                    {unread ? <span className="ml-2 rounded-full bg-pen px-2 py-0.5 align-middle text-[0.72rem] font-bold text-white">New</span> : null}
                  </span>
                  <span className="block text-[0.88rem] font-normal text-ink-soft">
                    {stampUK(message.createdAt)}
                    {showNames && message.forNames.length > 0 ? `, for ${message.forNames.join(" and ")}` : ""}
                  </span>
                </span>
                <ChevronDown aria-hidden="true" className={`size-5 shrink-0 text-ink-soft transition-transform ${isOpen ? "rotate-180" : ""}`} />
              </button>
            </h3>
            {isOpen ? (
              <p id={`message-${message.id}`} className="px-4 pb-5 pl-[2.6rem] break-words text-[1.02rem] leading-relaxed whitespace-pre-line">
                {message.body}
              </p>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
