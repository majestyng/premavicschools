// Subjects taught in each class at each campus.
//
// Used by the programmes and home pages, and as the starting list in the staff
// portal (a classroom with no saved subjects for a term gets these).
// Campus ids match lib/site.js: "ogun" is the Ota campus, "lagos" is Abule-Egba.

const OGUN_KG = [
  "Numeracy", "Literacy", "Social Habit", "Health Habit", "Nature Talk",
  "Shapes and Colour", "Practical Life", "Rhymes", "Handwriting",
];
const OGUN_NURSERY_1 = [
  "Numeracy", "Literacy", "Social Habit", "Health Habit", "Basic Science",
  "Rhymes", "Practical Life", "Shapes and Colour", "Handwriting",
];
const OGUN_NURSERY_2 = [
  "Numeracy", "Literacy", "Social Habit", "Health Habit", "Basic Science",
  "Quantitative", "Verbal", "Handwriting",
];
const OGUN_PRIMARY = [
  "Mathematics", "English Studies", "Basic Science and Technology (B.S.T)", "R.V.E",
  "Prevocational Studies (P.V.S)", "Verbal Reasoning", "Quantitative Reasoning",
  "Yoruba", "History", "Handwriting",
];

const LAGOS_KG = [
  "Numeracy", "Nature Talk", "Shapes and Colours", "Literacy", "Practical Life",
  "Rhymes", "Handwriting", "Health Habit", "Social Habit",
];
const LAGOS_NURSERY_1 = [
  "Numeracy", "Science", "Shapes and Colours", "Literacy", "Practical Life",
  "Rhymes", "Handwriting", "Health Habit", "Social Habit",
];
const LAGOS_NURSERY_2 = [
  "Mathematics", "Chess", "Social Habit", "Handwriting", "Verbal Reasoning",
  "Basic Science and Technology (BST)", "French", "Health Habit", "English Studies",
  "Quantitative Reasoning",
];
const LAGOS_PRIMARY = [
  "Mathematics", "Music", "Yoruba", "Chess", "History", "Handwriting",
  "Verbal Reasoning", "Basic Science and Technology", "French",
  "Christian Religious Studies and National Value (RVE)", "English Studies",
  "Quantitative Reasoning", "Prevocational Studies (PVS)",
];

// There is no Year 5 at either campus: Year 4 moves straight to Year 6.
const PRIMARY_CLASSES = ["Year 1", "Year 2", "Year 3", "Year 4", "Year 6"];

const byClass = (list, classes) => Object.fromEntries(classes.map((c) => [c, list]));

export const SUBJECTS = {
  ogun: {
    ...byClass(OGUN_KG, ["Preschool", "KG 1", "KG 2"]),
    ...byClass(OGUN_NURSERY_1, ["Nursery 1"]),
    ...byClass(OGUN_NURSERY_2, ["Nursery 2"]),
    ...byClass(OGUN_PRIMARY, PRIMARY_CLASSES),
  },
  lagos: {
    ...byClass(LAGOS_KG, ["Preschool", "KG 1", "KG 2"]),
    ...byClass(LAGOS_NURSERY_1, ["Nursery 1"]),
    ...byClass(LAGOS_NURSERY_2, ["Nursery 2"]),
    ...byClass(LAGOS_PRIMARY, PRIMARY_CLASSES),
  },
};

export const STAGE_CLASSES = {
  kindergarten: ["Preschool", "KG 1", "KG 2"],
  nursery: ["Nursery 1", "Nursery 2"],
  primary: PRIMARY_CLASSES,
};

/** Subject names for one class at one campus, or [] if none is listed. */
export function subjectNames(campus, className) {
  return SUBJECTS[campus]?.[className] ?? [];
}

// "Basic Science and Technology (B.S.T)" -> "basic-science-and-technology-b-s-t".
// Stable ids, so results entered against the default list stay attached to it.
const slug = (name) =>
  name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40).replace(/-$/, "");

/** The default subject list for a classroom, in the shape the portal stores. */
export function defaultSubjects(campus, className) {
  return subjectNames(campus, className).map((name, i) => ({ id: slug(name), name, order: i }));
}

function groupLabel(classes) {
  if (classes.length === 1) return classes[0];
  if (classes.length === 2) return `${classes[0]} & ${classes[1]}`;
  return `${classes[0]} to ${classes[classes.length - 1]}`;
}

/**
 * Subjects for a set of classes at one campus, with neighbouring classes that
 * share a list combined: [{ label: "Year 1 to Year 6", subjects: [...] }].
 */
export function subjectGroups(campus, classes) {
  const groups = [];
  for (const c of classes) {
    const list = subjectNames(campus, c);
    const key = list.join("|");
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.classes.push(c);
    else groups.push({ key, classes: [c], subjects: list });
  }
  return groups.map((g) => ({ label: groupLabel(g.classes), subjects: g.subjects }));
}
