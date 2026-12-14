// /api/admin/fees/[id]
//   PATCH  -> change the name, amount, kind, class or campus of a fee
//   DELETE -> remove a fee, if nobody has paid it yet

import { route, body, ok, callerWithRole, ApiError } from "@/lib/server/api";
import { read, update, remove } from "@/lib/server/firebase-admin";
import { audit, isCampus, isClass } from "@/lib/server/portal";
import { cleanItem, ALL_CLASSES, ALL_CAMPUSES } from "@/lib/server/fees";
import { GRADUATED } from "@/lib/academic";

async function load(id) {
  const item = await read(`fees/${id}`);
  if (!item) throw new ApiError("No fee with that ID.", 404);
  return item;
}

export const PATCH = route(async (request, { params }) => {
  const admin = await callerWithRole(request, "admin");
  const { id } = await params;
  await load(id);
  const data = await body(request);
  const changes = cleanItem(data, { partial: true });

  if (data.class !== undefined) {
    if (data.class !== ALL_CLASSES && (!isClass(data.class) || data.class === GRADUATED)) {
      throw new ApiError("Choose a class, or All classes.", 400);
    }
    changes.class = data.class;
  }
  if (data.campus !== undefined) {
    if (data.campus !== ALL_CAMPUSES && !isCampus(data.campus)) {
      throw new ApiError("Choose a campus, or All campuses.", 400);
    }
    changes.campus = data.campus;
  }

  await update(`fees/${id}`, changes);
  await audit(admin.email, "fee-updated", { id, changes });
  return ok({ changes });
});

export const DELETE = route(async (request, { params }) => {
  const admin = await callerWithRole(request, "admin");
  const { id } = await params;
  const item = await load(id);
  const payments = (await read(`feePayments/${id}`)) || {};
  if (Object.keys(payments).length) {
    throw new ApiError(
      `${item.name} has been paid by ${Object.keys(payments).length} ${Object.keys(payments).length === 1 ? "parent" : "parents"}, so it cannot be removed. Payments are kept as the record.`,
      409
    );
  }
  await remove(`fees/${id}`);
  await audit(admin.email, "fee-removed", { id, name: item.name });
  return ok({ removed: true });
});
