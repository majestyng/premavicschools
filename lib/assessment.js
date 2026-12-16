// Affective traits, psychomotor skills and remarks printed on a result.
//
// The section applies to Nursery 1 through Year 6, at either campus. It is
// not used for Preschool, KG 1, KG 2 or Graduated.
//
// Stored with the result in Realtime Database:
//   results/{session}/{term}/{uid}/assessment = {
//     affective: { attentiveness: 4, ... },        integers 1-5
//     psychomotor: { handlingOfTools: 5, ... },    integers 1-5
//     classTeacherComment, classTeacherSign,
//     headTeacherComment, headTeacherSign,
//   }
// The Head Teacher's comment is written by an administrator only, and their
// signature from settings is attached to it on the server. The result's own
// uploaded/updated date is shown in place of a hand-entered date.
// A signature is a short typed name, or an image data URL (the same way the
// Head Teacher's signature is stored in settings), so it can be shown either way.

import { CLASSES, GRADUATED } from "@/lib/academic";

export const RATING_SCALE = [
  { value: 1, label: "Very Poor" },
  { value: 2, label: "Poor" },
  { value: 3, label: "Fair" },
  { value: 4, label: "Good" },
  { value: 5, label: "Excellent" },
];

export const RATING_LABEL = Object.fromEntries(RATING_SCALE.map((r) => [r.value, r.label]));

export const AFFECTIVE_TRAITS = [
  { id: "attentiveness", label: "Attentiveness" },
  { id: "attitudeOfSchoolWork", label: "Attitude of School work" },
  { id: "cooperationWithOthers", label: "Cooperation with others" },
  { id: "emotionStability", label: "Emotion Stability" },
  { id: "leadership", label: "Leadership" },
  { id: "attendance", label: "Attendance" },
  { id: "neatness", label: "Neatness" },
  { id: "perseverance", label: "Perseverance" },
  { id: "politeness", label: "Politeness" },
  { id: "punctuality", label: "Punctuality" },
  { id: "speakingOrWriting", label: "Speaking / Writing" },
  { id: "organisationAbility", label: "Organisation Ability" },
  { id: "relationshipWithOthers", label: "Relationship with others" },
];

export const PSYCHOMOTOR_SKILLS = [
  { id: "handlingOfTools", label: "Handling of Tools" },
  { id: "handwriting", label: "Handwriting" },
  { id: "verbalFluency", label: "Verbal Fluency" },
  { id: "processingSpeed", label: "Processing Speed" },
  { id: "retentiveness", label: "Retentiveness" },
];

const FIRST_CLASS = "Nursery 1";

/** Does this class carry the affective/psychomotor section? Nursery 1 to Year 6. */
export function hasAssessment(className) {
  // Year 5 was removed; an old record holding it is read as Year 6.
  const cls = className === "Year 5" ? "Year 6" : className;
  if (!cls || cls === GRADUATED) return false;
  const i = CLASSES.indexOf(cls);
  return i >= 0 && i >= CLASSES.indexOf(FIRST_CLASS);
}

export const emptyAssessment = () => ({
  affective: {},
  psychomotor: {},
  classTeacherComment: "",
  classTeacherSign: "",
  headTeacherComment: "",
  headTeacherSign: "",
});

/** Normalise whatever came back from the database into the shape the forms edit. */
export function assessmentValue(stored) {
  const base = emptyAssessment();
  if (!stored) return base;
  return {
    ...base,
    ...stored,
    affective: { ...(stored.affective || {}) },
    psychomotor: { ...(stored.psychomotor || {}) },
  };
}

/** Any rating, comment, date or signature filled in? */
export function hasAssessmentContent(a) {
  if (!a) return false;
  return Boolean(
    Object.keys(a.affective || {}).length ||
      Object.keys(a.psychomotor || {}).length ||
      a.classTeacherComment ||
      a.classTeacherSign ||
      a.headTeacherComment ||
      a.headTeacherSign
  );
}

/** A signature is either a typed name or an image data URL. */
export const isSignatureImage = (v) => /^data:image\/(png|jpeg);base64,/.test(String(v || ""));
