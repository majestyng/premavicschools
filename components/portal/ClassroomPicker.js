"use client";

// Admin: tick one or more classrooms (class at a campus) for a staff member.
// A staff member can teach several classes, and several staff members can be
// ticked for the same class — nothing here assumes one-to-one.

import { useId } from "react";
import { CLASSES, GRADUATED, classroomId } from "@/lib/academic";
import { site } from "@/lib/site";

const TEACHABLE = CLASSES.filter((c) => c !== GRADUATED);

export default function ClassroomPicker({
  name = "classrooms",
  selected = [],
  onChange,
  label = "Classrooms",
  hint = "tick one or more",
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const chosen = new Set(selected || []);

  function toggle(id, on) {
    const next = new Set(chosen);
    if (on) next.add(id);
    else next.delete(id);
    onChange?.([...next]);
  }

  return (
    <div className="field">
      <span className="classroom-picker-label" id={`${uid}-label`}>
        {label} {hint && <span className="hint">({hint})</span>}
      </span>
      <div className="classroom-picker" role="group" aria-labelledby={`${uid}-label`}>
        {site.campuses.map((campus) => (
          <div className="classroom-picker-campus" key={campus.id}>
            <p className="classroom-picker-campus-name">
              {campus.name} <span className="muted">· {campus.state}</span>
            </p>
            <div className="classroom-picker-grid">
              {TEACHABLE.map((cls) => {
                const id = classroomId(cls, campus.id);
                const inputId = `${uid}-${id}`;
                return (
                  <label className="classroom-picker-option" key={id} htmlFor={inputId}>
                    <input
                      id={inputId}
                      type="checkbox"
                      name={name}
                      value={id}
                      checked={chosen.has(id)}
                      onChange={(e) => toggle(id, e.currentTarget.checked)}
                    />
                    <span>{cls}</span>
                  </label>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <p className="field-note">
        {chosen.size
          ? `${chosen.size} ${chosen.size === 1 ? "classroom" : "classrooms"} selected.`
          : "No classrooms selected yet."}{" "}
        More than one staff member can teach the same class.
      </p>
    </div>
  );
}
