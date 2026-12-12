"use client";

import { useState } from "react";

type PreviewRow = { rowNumber: number; name: string; contact: string; department: string | null; status: string; errors: string[] };
type PreviewSummary = { totalRows: number; validCount: number; invalidCount: number; duplicateCount: number };

export function ParticipantsCsvTools({ roomId, roomStatus }: { roomId: string; roomStatus: string }) {
  const [fileName, setFileName] = useState<string | null>(null);
  const [csv, setCsv] = useState<string>("");
  const [previewRows, setPreviewRows] = useState<PreviewRow[] | null>(null);
  const [summary, setSummary] = useState<PreviewSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);

  const canImport = roomStatus === "OPEN";

  async function onFile(file: File | null) {
    setError(null); setSuccess(null); setPreviewRows(null); setSummary(null); setCsv(""); setFileName(file?.name ?? null);
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".csv")) { setError("Please select a .csv file."); return; }
    const text = await file.text();
    setCsv(text);
  }

  async function preview() {
    if (!csv.trim()) { setError("Choose a CSV file first."); return; }
    setLoading(true); setError(null); setSuccess(null);
    try {
      const res = await fetch(`/api/rooms/${roomId}/participants/import`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ csv, commit: false }) });
      const json = await res.json().catch(() => null) as { data?: { rows?: PreviewRow[]; summary?: PreviewSummary; importedCount?: number }; error?: { message?: string } } | null;
      if (!res.ok) { setError(json?.error?.message || "Could not validate CSV."); return; }
      setPreviewRows(json?.data?.rows ?? []);
      setSummary(json?.data?.summary ?? null);
    } catch { setError("Network error while validating CSV."); } finally { setLoading(false); }
  }

  async function commitImport() {
    if (!csv.trim()) { setError("Choose a CSV file first."); return; }
    if (!summary || summary.invalidCount > 0) { setError("Fix CSV errors before importing."); return; }
    if (!window.confirm(`Import ${summary.validCount} participant(s) as pending? They must complete registration via a claim link.`)) return;
    setImporting(true); setError(null); setSuccess(null);
    try {
      const res = await fetch(`/api/rooms/${roomId}/participants/import`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ csv, commit: true }) });
      const json = await res.json().catch(() => null) as { data?: { rows?: PreviewRow[]; summary?: PreviewSummary; importedCount?: number }; error?: { message?: string } } | null;
      if (!res.ok) { setError(json?.error?.message || "Could not import CSV."); return; }
      setSuccess(`${json?.data?.importedCount ?? 0} participant(s) imported as pending. Generate a claim link for each person and share it manually.`);
      setPreviewRows(null); setSummary(null); setCsv(""); setFileName(null);
      // Refresh page to show imported participants
      window.location.reload();
    } catch { setError("Network error while importing CSV."); } finally { setImporting(false); }
  }

  async function downloadExport() {
    setError(null); setSuccess(null);
    const res = await fetch(`/api/rooms/${roomId}/export`, { method: "GET" });
    if (!res.ok) {
      const json = await res.json().catch(() => null) as { data?: { rows?: PreviewRow[]; summary?: PreviewSummary; importedCount?: number }; error?: { message?: string } } | null;
      setError(json?.error?.message || "Could not export participants.");
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "participants.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="mt-6 rounded-2xl border bg-white p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">CSV import / export</h2>
          <p className="mt-1 text-sm text-muted-foreground">Import participants (Name, Phone/Email, Department) or export a participant report. Imports are disabled after the draw.</p>
        </div>
        <button type="button" onClick={downloadExport} className="rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted">Export participants CSV</button>
      </div>

      <div className="mt-4 rounded-lg border bg-muted/20 p-4">
        <p className="text-sm font-medium">Import CSV</p>
        <p className="mt-1 text-xs text-muted-foreground">Required columns: <span className="font-mono">Name, Phone/Email</span>. Optional: <span className="font-mono">Department</span>. Imported rows are created as <strong>Pending</strong> and are not draw-eligible until the participant completes registration via a claim link.</p>
        {!canImport && <p className="mt-2 text-xs text-amber-800">Import is unavailable because this room is not open (or has been drawn).</p>}
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <input type="file" accept=".csv,text/csv" disabled={!canImport || loading || importing} onChange={(e) => void onFile(e.target.files?.[0] ?? null)} className="block text-sm" />
          <button type="button" onClick={() => void preview()} disabled={!canImport || !csv || loading || importing} className="rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted disabled:opacity-60">{loading ? "Validating..." : "Validate & preview"}</button>
          <button type="button" onClick={() => void commitImport()} disabled={!canImport || !summary || summary.invalidCount > 0 || summary.validCount === 0 || importing} className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-95 disabled:opacity-60">{importing ? "Importing..." : "Import valid rows"}</button>
          {fileName && <span className="text-xs text-muted-foreground">{fileName}</span>}
        </div>
        {error && <p className="mt-3 text-sm text-red-700" role="alert">{error}</p>}
        {success && <p className="mt-3 text-sm text-green-700" role="status">{success}</p>}

        {summary && (
          <div className="mt-4">
            <div className="flex flex-wrap gap-2 text-xs">
              <span className="rounded-full border bg-white px-2.5 py-1">Total: {summary.totalRows}</span>
              <span className="rounded-full border bg-green-50 px-2.5 py-1 text-green-700">Valid: {summary.validCount}</span>
              <span className="rounded-full border bg-red-50 px-2.5 py-1 text-red-700">Errors: {summary.invalidCount}</span>
              <span className="rounded-full border bg-amber-50 px-2.5 py-1 text-amber-800">Duplicates: {summary.duplicateCount}</span>
            </div>
            <div className="mt-3 overflow-x-auto rounded-lg border bg-white">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-muted/30 text-xs uppercase tracking-wide text-muted-foreground"><tr><th className="px-3 py-2">Row</th><th className="px-3 py-2">Name</th><th className="px-3 py-2">Phone/Email</th><th className="px-3 py-2">Department</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Errors</th></tr></thead>
                <tbody className="divide-y">
                  {(previewRows ?? []).map((r) => (
                    <tr key={r.rowNumber} className={r.errors.length ? "bg-red-50/40" : ""}>
                      <td className="px-3 py-2 text-muted-foreground">{r.rowNumber}</td>
                      <td className="px-3 py-2">{r.name || <span className="text-muted-foreground">(missing)</span>}</td>
                      <td className="px-3 py-2">{r.contact || <span className="text-muted-foreground">(missing)</span>}</td>
                      <td className="px-3 py-2">{r.department || <span className="text-muted-foreground">—</span>}</td>
                      <td className="px-3 py-2">{r.errors.length ? <span className="text-red-700">Error</span> : <span className="text-green-700">Valid</span>}</td>
                      <td className="px-3 py-2 text-xs text-red-700">{r.errors.join(" ")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
