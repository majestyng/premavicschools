"use client";

// One line of provenance under a result: who uploaded it, who last updated
// it, and who corrected it afterwards. Written on the server whenever a
// result is saved, so it always matches what was stored.

export default function ResultAudit({ result }) {
  if (!result) return null;
  const when = (t) => (t ? `, ${new Date(t).toLocaleString("en-GB")}` : "");
  const uploadedBy = result.uploadedBy || result.updatedBy;
  const uploadedAt = result.uploadedAt || result.updatedAt;

  return (
    <p className="muted result-by">
      Uploaded by {uploadedBy || "–"}
      {when(uploadedAt)}
      <br />
      Last updated by {result.updatedBy || "–"}
      {when(result.updatedAt)}
      {result.correctedBy && (
        <>
          <br />
          Corrected by {result.correctedBy}
          {when(result.correctedAt)}
        </>
      )}
    </p>
  );
}
