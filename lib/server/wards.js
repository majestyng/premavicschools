// Children (wards) on a parent's account.
//
//   wardRequests/{id}       { parentUid, parentEmail, campus, class, bio, createdAt }
//                           a child waiting for approval by staff or admin
//   students/{childId}      { parentUid, isWard: true, email, campus, baseline, bio, bioComplete }
//                           an approved child, filed like any other student
//
// The account's own student keeps its login uid. Children use a generated id.

import { read, write, remove, adminDb } from "./firebase-admin";
import { ApiError } from "./api";
import { audit, bioFields, bioIsComplete, cleanBio, isCampus, isClass, allStudents, placement } from "./portal";
import { currentSession, GRADUATED, classroomId } from "@/lib/academic";

export const MAX_CHILDREN = 10;

export async function childrenOf(parentUid) {
  return (await allStudents())
    .filter((s) => s.parentUid === parentUid)
    .map((s) => ({
      id: s.uid,
      name: s.bio?.fullName || "",
      class: placement(s).class || null,
      campus: s.campus || null,
      bio: s.bio || {},
      bioComplete: Boolean(s.bioComplete),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function pendingRequestsOf(parentUid) {
  const all = (await read("wardRequests")) || {};
  return Object.entries(all)
    .filter(([, r]) => r.parentUid === parentUid)
    .map(([id, r]) => ({ id, name: r.bio?.fullName || "", class: r.class, campus: r.campus, createdAt: r.createdAt }));
}

/** A parent asks to add a child. Nothing is placed until staff or admin approve it. */
export async function requestChild({ parentUid, parentEmail, data }) {
  const existing = (await childrenOf(parentUid)).length + (await pendingRequestsOf(parentUid)).length;
  if (existing >= MAX_CHILDREN) {
    throw new ApiError(`An account can have up to ${MAX_CHILDREN} children.`, 400);
  }
  if (!isCampus(data.campus)) throw new ApiError("Choose a campus.", 400);
  if (!isClass(data.class) || data.class === GRADUATED) throw new ApiError("Choose the child's class.", 400);

  const fields = await bioFields();
  const bio = cleanBio(data.bio, fields);
  if (!bio.fullName) throw new ApiError("Enter the child's full name.", 400);
  if (!bioIsComplete(bio, fields)) {
    throw new ApiError("Fill in every required bio-data field for the child.", 400);
  }

  const ref = adminDb().ref("wardRequests").push();
  await ref.set({
    parentUid,
    parentEmail,
    campus: data.campus,
    class: data.class,
    bio,
    createdAt: Date.now(),
  });
  await audit(parentEmail, "child-requested", { requestId: ref.key, name: bio.fullName, class: data.class });
  return { id: ref.key };
}

/** A parent withdraws their own pending request. */
export async function cancelRequest({ parentUid, requestId }) {
  const req = await read(`wardRequests/${requestId}`);
  if (!req || req.parentUid !== parentUid) throw new ApiError("That request was not found.", 404);
  await remove(`wardRequests/${requestId}`);
}

/** All pending requests, for staff and admin. */
export async function allRequests() {
  const all = (await read("wardRequests")) || {};
  return Object.entries(all)
    .map(([id, r]) => ({
      id,
      name: r.bio?.fullName || "",
      parentEmail: r.parentEmail,
      campus: r.campus,
      class: r.class,
      classroom: r.class && r.campus ? classroomId(r.class, r.campus) : null,
      bio: r.bio || {},
      createdAt: r.createdAt,
    }))
    .sort((a, b) => a.createdAt - b.createdAt);
}

/**
 * Guard a decision on a request. Admins (allowedClassrooms == null) may decide
 * any request; staff may only decide requests for a classroom assigned to
 * them. Only an administrator can approve requests from other classes.
 */
function assertCanDecide(req, allowedClassrooms) {
  if (allowedClassrooms == null) return;
  const room = req.class && req.campus ? classroomId(req.class, req.campus) : null;
  if (!room || !allowedClassrooms.includes(room)) {
    throw new ApiError(
      "This request is for a classroom you are not assigned to. Only an administrator can decide requests for other classes.",
      403
    );
  }
}

/** Approve: the child is filed as a student on the parent's account. */
export async function approveRequest({ requestId, by, allowedClassrooms }) {
  const req = await read(`wardRequests/${requestId}`);
  if (!req) throw new ApiError("That request has already been dealt with.", 404);
  assertCanDecide(req, allowedClassrooms);

  const childId = `ward${adminDb().ref().push().key}`;
  const fields = await bioFields();
  await write(`students/${childId}`, {
    email: req.parentEmail,
    parentUid: req.parentUid,
    isWard: true,
    campus: req.campus,
    baseline: { class: req.class, session: currentSession() },
    bio: req.bio,
    bioComplete: bioIsComplete(req.bio, fields),
    createdAt: Date.now(),
  });
  await remove(`wardRequests/${requestId}`);
  await audit(by, "child-approved", { childId, requestId, name: req.bio?.fullName, class: req.class });
  return { id: childId };
}

/** Delete: the request is dropped and nothing is filed. */
export async function deleteRequest({ requestId, by, allowedClassrooms }) {
  const req = await read(`wardRequests/${requestId}`);
  if (!req) throw new ApiError("That request has already been dealt with.", 404);
  assertCanDecide(req, allowedClassrooms);
  await remove(`wardRequests/${requestId}`);
  await audit(by, "child-request-deleted", { requestId, name: req.bio?.fullName });
}
