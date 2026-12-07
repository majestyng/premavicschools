"use client";

import { useState } from "react";

// Event days: choose one to open its photos. Each day is empty until its
// photos are added (see EVENT_DAYS in lib/gallery.js).
export default function EventDays({ days }) {
  const [open, setOpen] = useState(null);
  const day = days.find((d) => d.id === open) || null;

  return (
    <div className="event-days">
      <div className="gallery-filters" role="group" aria-label="Event days">
        {days.map((d) => (
          <button
            key={d.id}
            type="button"
            className="gallery-chip"
            aria-selected={open === d.id}
            onClick={() => setOpen(open === d.id ? null : d.id)}
          >
            {d.title}
          </button>
        ))}
      </div>

      {day && (
        <div className="event-day-panel">
          <h3>{day.title}</h3>
          {day.date && <p className="gallery-date">{day.date}</p>}
          <p>No photos yet. Pictures from this day will appear here.</p>
        </div>
      )}
    </div>
  );
}
