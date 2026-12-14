// /api/admin/settings
//   GET    — PIN price, bio-data fields, and the Head Teacher's signature.
//   PATCH  — { pinPrice }, { bioFields: [{ id?, label, type, required }] },
//            and/or { headSignature } (a PNG or JPEG data URL, or null to remove it)

import { route, body, ok, callerWithRole, ApiError } from "@/lib/server/api";
import { write } from "@/lib/server/firebase-admin";
import { pinPrice, bioFields, BIO_TYPES, audit, headSignature } from "@/lib/server/portal";

export const GET = route(async (request) => {
  await callerWithRole(request, "admin");
  return ok({
    pinPrice: await pinPrice(),
    bioFields: await bioFields(),
    bioTypes: BIO_TYPES,
    headSignature: await headSignature(),
  });
});

const slug = (s) =>
  String(s)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/ (\w)/g, (_, c) => c.toUpperCase())
    .slice(0, 40);

// A signature is stored in the database, so keep it small (about 150 KB).
const SIGNATURE = /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/;
const MAX_SIGNATURE = 200_000;

export const PATCH = route(async (request) => {
  const admin = await callerWithRole(request, "admin");
  const data = await body(request);
  const changes = {};

  if (data.pinPrice !== undefined) {
    const price = Math.round(Number(data.pinPrice));
    if (!Number.isFinite(price) || price < 1 || price > 10_000_000) {
      throw new ApiError("Enter a PIN price in naira, greater than zero.", 400);
    }
    await write("settings/public/pinPrice", price);
    changes.pinPrice = price;
  }

  if (data.headSignature !== undefined) {
    if (data.headSignature === null) {
      await write("settings/headTeacher/signature", null);
      changes.headSignature = "removed";
    } else {
      const value = String(data.headSignature);
      if (!SIGNATURE.test(value) || value.length > MAX_SIGNATURE) {
        throw new ApiError("The signature must be a PNG or JPEG image under about 150 KB.", 400);
      }
      await write("settings/headTeacher", { signature: value, updatedBy: admin.email, updatedAt: Date.now() });
      changes.headSignature = "saved";
    }
  }

  if (data.bioFields !== undefined) {
    if (!Array.isArray(data.bioFields)) throw new ApiError("bioFields must be a list.", 400);
    const value = {};
    const seen = new Set(["fullName"]);
    data.bioFields
      .filter((f) => f && f.id !== "fullName")
      .forEach((f, i) => {
        const label = String(f.label || "").trim();
        if (!label) throw new ApiError("Every field needs a label.", 400);
        const type = BIO_TYPES.includes(f.type) ? f.type : "text";
        let id = f.id && /^[A-Za-z0-9]+$/.test(f.id) ? f.id : slug(label) || `field${i}`;
        while (seen.has(id)) id = `${id}${i}`;
        seen.add(id);
        value[id] = { label, type, required: Boolean(f.required), order: i + 1 };
      });
    // Removing a field hides it from the form. Answers already given stay in
    // the student's record, so nothing is lost if it is added back.
    await write("settings/bioFields", value);
    changes.bioFields = Object.keys(value);
  }

  await audit(admin.email, "update-settings", changes);
  return ok({
    changes,
    pinPrice: await pinPrice(),
    bioFields: await bioFields(),
    headSignature: await headSignature(),
  });
});
