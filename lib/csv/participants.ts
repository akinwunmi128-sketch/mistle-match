export type ParsedParticipantCsvRow = {
  rowNumber: number;
  name: string;
  contact: string; // original
  phone: string | null;
  email: string | null;
  department: string | null;
  errors: string[];
};

export type CsvPreview = {
  rows: ParsedParticipantCsvRow[];
  validRows: ParsedParticipantCsvRow[];
  invalidRows: ParsedParticipantCsvRow[];
  duplicateRows: ParsedParticipantCsvRow[];
  // duplicates within file or against existing participants
};

// Minimal CSV parser supporting quoted fields and commas/newlines inside quotes.
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  const input = text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      // skip fully empty trailing lines
      if (row.some((c) => c.trim() !== "")) rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.some((c) => c.trim() !== "")) rows.push(row);
  }
  return rows;
}

function normalizeHeader(h: string): string {
  return h.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

export function detectColumns(header: string[]): { name: number; contact: number; department: number } | null {
  const normalized = header.map(normalizeHeader);
  const find = (...candidates: string[]) => normalized.findIndex((h) => candidates.includes(h));
  const name = find("name", "full_name", "participant_name");
  const contact = find("phone_email", "phone", "email", "phone_or_email", "contact", "whatsapp", "whatsapp_number");
  const department = find("department", "group", "team", "dept");
  if (name === -1 || contact === -1) return null;
  return { name, contact, department };
}
