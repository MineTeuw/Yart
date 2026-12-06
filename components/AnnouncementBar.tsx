"use client";

import { useEffect, useState } from "react";
import { Megaphone, X } from "lucide-react";

export default function AnnouncementBar() {
  const [message, setMessage] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/content", { cache: "no-store" })
      .then((response) => response.json())
      .then((payload) => {
        if (cancelled || !payload?.ok) return;
        const text = typeof payload.announcement === "string" ? payload.announcement.trim() : "";
        if (!text) return;
        if (sessionStorage.getItem("yart_announcement_dismissed") === text) return;
        setMessage(text);
      })
      .catch(() => {
        // No announcement is better than a broken bar.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!message) return null;

  const dismiss = () => {
    try {
      sessionStorage.setItem("yart_announcement_dismissed", message);
    } catch {
      // Ignore private-mode storage errors.
    }
    setMessage("");
  };

  return (
    <div className="announcement-bar" role="status">
      <span className="announcement-icon" aria-hidden="true">
        <Megaphone size={14} />
      </span>
      <p>{message}</p>
      <button type="button" className="announcement-close" onClick={dismiss} aria-label="Dismiss announcement">
        <X size={14} />
      </button>
    </div>
  );
}
