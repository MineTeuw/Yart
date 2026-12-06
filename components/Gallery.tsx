"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, Expand, Snowflake } from "lucide-react";
import { gallery } from "@/lib/config";

const tabs = [
  {
    id: "home",
    label: "Main menu",
    count: null as number | null,
    image: "/assets/home.png",
    blurb: "Your new main menu, with the Yart winter coat on.",
  },
  ...gallery,
];

export default function Gallery() {
  const [activeId, setActiveId] = useState(tabs[0].id);
  const index = tabs.findIndex((tab) => tab.id === activeId);
  const active = tabs[index];

  const move = (direction: number) => {
    const next = (index + direction + tabs.length) % tabs.length;
    setActiveId(tabs[next].id);
  };

  return (
    <div className="gallery">
      <div className="gallery-tabs" role="tablist" aria-label="Client screens">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={tab.id === activeId}
            className={`gallery-tab ${tab.id === activeId ? "is-active" : ""}`}
            onClick={() => setActiveId(tab.id)}
          >
            <span className="gallery-tab-label">{tab.label}</span>
            {tab.count !== null ? <span className="gallery-tab-count">{tab.count}</span> : null}
          </button>
        ))}
      </div>

      <div className="gallery-stage">
        <div className="gallery-window">
          <div className="gallery-window-bar">
            <span className="window-dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span className="gallery-window-title">Yart Client / {active.label}</span>
            <span className="gallery-window-pill">
              <Snowflake size={11} /> winter build
            </span>
          </div>
          <div className="gallery-image-wrap" key={active.id}>
            <img src={active.image} alt={`Yart Client ${active.label} interface`} loading="lazy" />
          </div>
        </div>

        <div className="gallery-caption">
          <div>
            <span className="gallery-caption-kicker">{active.label}</span>
            <p>{active.blurb}</p>
          </div>
          <div className="gallery-caption-actions">
            <button type="button" className="icon-btn" onClick={() => move(-1)} aria-label="Previous screen">
              <ChevronLeft size={17} />
            </button>
            <button type="button" className="icon-btn" onClick={() => move(1)} aria-label="Next screen">
              <ChevronRight size={17} />
            </button>
            <a
              href={active.image}
              target="_blank"
              rel="noreferrer"
              className="icon-btn"
              aria-label="Open full size screenshot"
            >
              <Expand size={16} />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
