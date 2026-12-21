// /api/admin/payments
//   GET                         -> { students }          every student and parent, for choosing
//   GET  ?report=outstanding    -> { students }          every student with bills still owed, bills included
//   GET  ?uid=...               -> { student, bills }    one student's school and other fee bills
//   PATCH { uid, feeId, paid }  -> { bills }             mark one bill paid or unpaid

import { route, body, ok, callerWithRole, ApiError } from "@/lib/server/api";
import { allStudents } from "@/lib/server/portal";
import { billsForStudent, setBillPaid, outstandingReport } from "@/lib/server/fees";

export const GET = route(async (request) => {
  await callerWithRole(request, "admin");
  const params = new URL(request.url).searchParams;
  const uid = params.get("uid");

  if (params.get("report") === "outstanding") {
    return ok({ students: await outstandingReport() });
  }

  if (!uid) {
    const students = (await allStudents())
      .map((s) => ({
        uid: s.uid,
        name: s.bio?.fullName || "",
        email: s.email,
        campus: s.campus || null,
      }))
      .sort((a, b) => (a.name || a.email).localeCompare(b.name || b.email));
    return ok({ students });
  }

  const student = (await allStudents()).find((s) => s.uid === uid);
  if (!student) throw new ApiError("Student not found.", 404);
  const { bills, owed } = await billsForStudent(uid);
  return ok({
    student: { uid, name: student.bio?.fullName || "", email: student.email },
    bills,
    owed,
  });
});

export const PATCH = route(async (request) => {
  const admin = await callerWithRole(request, "admin");
  const data = await body(request);
  if (!data.uid || !data.feeId || typeof data.paid !== "boolean") {
    throw new ApiError("Choose a student, a bill, and whether it is paid.", 400);
  }
  const { bills, owed } = await setBillPaid({
    uid: String(data.uid),
    feeId: String(data.feeId),
    paid: data.paid,
    by: admin.email,
  });
  return ok({ bills, owed });
});
