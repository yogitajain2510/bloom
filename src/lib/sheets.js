/**
 * Google Sheets sync for finance data.
 *
 * Bloom creates a "Bloom Finance" spreadsheet (scope: drive.file, so it can only touch files it created)
 * with one tab per collection. Each row carries an ID column so rows can be matched to app records.
 *
 * Two-way merge per record, using the fingerprints saved at the previous sync as the common base:
 *   - changed only in the app   → app wins        - changed only in the sheet → sheet wins
 *   - changed in both           → app wins        - deleted on one side       → deleted everywhere
 *   - new row in the sheet (blank ID) → added to the app and given an ID
 * Incomplete rows typed in the sheet (e.g. no amount yet) are left untouched until they're complete.
 */
import { EXPENSE_CATEGORIES, INCOME_SOURCES, INVESTMENT_TYPES, KEYS } from './defaults';
import { uid } from './utils';

const API = 'https://sheets.googleapis.com/v4/spreadsheets';
export const SHEETS_SCOPE = 'https://www.googleapis.com/auth/drive.file';
export const SHEET_TITLE = 'Bloom Finance';

export class SheetsAuthError extends Error {}

/* ---------------- Column definitions ---------------- */

const DATE = 'date';
const NUMBER = 'number';

export const COLLECTIONS = [
  {
    id: 'expenses',
    key: KEYS.expenses,
    tabs: ['Expenses Normal', 'Expenses Credit Cards'],
    columns: [
      { header: 'Date', field: 'date', type: DATE },
      { header: 'Amount', field: 'amount', type: NUMBER },
      { header: 'Payment Mode', field: 'method' },
      { header: 'Category', field: 'category', options: EXPENSE_CATEGORIES.map((c) => c.value) },
      { header: 'Note', field: 'note' },
      { header: 'ID', field: 'id' },
    ],
    isComplete: (r) => Boolean(r.date) && r.amount !== 0,
    defaults: { category: 'Other' },
    sortKey: (r) => r.date,
  },
  {
    id: 'earnings',
    key: KEYS.earnings,
    tabs: ['Earnings'],
    columns: [
      { header: 'Date', field: 'date', type: DATE },
      { header: 'Amount', field: 'amount', type: NUMBER },
      { header: 'Source', field: 'category', options: INCOME_SOURCES.map((c) => c.value) },
      { header: 'Note', field: 'note' },
      { header: 'ID', field: 'id' },
    ],
    isComplete: (r) => Boolean(r.date) && r.amount !== 0,
    defaults: { category: 'Other' },
    sortKey: (r) => r.date,
  },
  {
    id: 'investments',
    key: KEYS.investments,
    tabs: ['Investments'],
    columns: [
      { header: 'Name', field: 'name' },
      { header: 'Type', field: 'type', options: INVESTMENT_TYPES.map((c) => c.value) },
      { header: 'Invested', field: 'invested', type: NUMBER },
      { header: 'Current Value', field: 'current', type: NUMBER },
      { header: 'Monthly SIP', field: 'sip', type: NUMBER },
      { header: 'Start Date', field: 'startDate', type: DATE },
      { header: 'ID', field: 'id' },
    ],
    isComplete: (r) => Boolean(r.name),
    defaults: { type: 'Other' },
    sortKey: (r) => r.startDate || '',
  },
];

export const ALL_TABS = COLLECTIONS.flatMap((c) => c.tabs);

/* ---------------- Value conversion ---------------- */

const text = (v) => (v == null ? '' : String(v).trim());

const toNumber = (v) => {
  if (typeof v === 'number') return v;
  const n = Number(text(v).replace(/[^0-9.-]/g, ''));
  return Number.isFinite(n) ? n : 0;
};

const pad2 = (n) => String(n).padStart(2, '0');

function isoDate(y, m, d) {
  const date = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
  if (date.getUTCMonth() !== Number(m) - 1) return '';
  return `${date.getUTCFullYear()}-${pad2(m)}-${pad2(d)}`;
}

/** Accepts Sheets date serials, yyyy-mm-dd, dd/mm/yyyy (day first) or text like "8 Dec 2026". */
export function parseSheetDate(v) {
  if (v === '' || v == null) return '';
  if (typeof v === 'number') return new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 86400000).toISOString().slice(0, 10);
  const s = text(v);
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return isoDate(m[1], m[2], m[3]);
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/);
  if (m) return isoDate(m[3].length === 2 ? `20${m[3]}` : m[3], m[2], m[1]);
  const t = Date.parse(s);
  if (Number.isNaN(t)) return '';
  const d = new Date(t);
  return isoDate(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

function fromCell(col, raw) {
  if (col.type === DATE) return parseSheetDate(raw);
  if (col.type === NUMBER) return toNumber(raw);
  return text(raw);
}

function toCell(col, value) {
  if (col.type === NUMBER) return Number(value) || 0;
  if (col.type === DATE) return value || '';
  const s = text(value);
  // Stop text that looks like a formula from being evaluated by Sheets
  return /^[=+\-@]/.test(s) ? `'${s}` : s;
}

export function fingerprint(collection, record) {
  return JSON.stringify(
    collection.columns
      .filter((c) => c.field !== 'id')
      .map((c) => (c.type === NUMBER ? Number(record[c.field]) || 0 : text(record[c.field]))),
  );
}

/* ---------------- Parsing & merging ---------------- */

const isBlankRow = (row) => !row || row.every((cell) => text(cell) === '');

/** Turns a tab's values (header row first) into records, keeping incomplete rows aside untouched. */
export function parseTab(collection, values, seenIds = new Set()) {
  const [header = [], ...rows] = values;
  const canonical = collection.columns.map((c) => c.header.toLowerCase());
  const actual = header.map((h) => text(h).toLowerCase());
  const index = Object.fromEntries(collection.columns.map((c, i) => {
    const found = actual.indexOf(c.header.toLowerCase());
    return [c.field, found >= 0 ? found : i];
  }));

  const records = [];
  const pending = [];
  const pendingIds = new Set();
  let missingIds = false;
  rows.forEach((row) => {
    if (isBlankRow(row)) return;
    const record = {};
    collection.columns.forEach((c) => { record[c.field] = fromCell(c, row[index[c.field]]); });
    if (!collection.isComplete(record)) {
      pending.push(row);
      if (record.id) pendingIds.add(record.id);
      return;
    }
    Object.entries(collection.defaults).forEach(([k, v]) => { if (!record[k]) record[k] = v; });
    if (!record.id || seenIds.has(record.id)) {
      record.id = uid();
      missingIds = true;
    }
    seenIds.add(record.id);
    records.push(record);
  });

  return { records, pending, pendingIds, missingIds, headerOk: canonical.join('|') === actual.slice(0, canonical.length).join('|') };
}

/**
 * Three-way merge of app and sheet records against the fingerprints from the last sync.
 * `keepIds` are rows being edited in the sheet (incomplete): their app records are kept as they are.
 */
export function mergeRecords({ app, sheet, base, fp, keepIds = new Set(), now = new Date().toISOString() }) {
  const appById = new Map(app.map((r) => [r.id, r]));
  const sheetById = new Map(sheet.map((r) => [r.id, r]));
  const added = [];
  const kept = [];

  app.forEach((a) => {
    const s = sheetById.get(a.id);
    const known = a.id in base;
    if (!s) {
      if (!known || keepIds.has(a.id)) kept.push(a); // otherwise it was deleted in the sheet
      return;
    }
    const af = fp(a);
    const sf = fp(s);
    const sheetChangedOnly = af === base[a.id] && sf !== base[a.id];
    kept.push(sheetChangedOnly ? { ...a, ...s } : a);
  });

  sheet.forEach((s) => {
    if (!appById.has(s.id) && !(s.id in base)) added.push({ createdAt: now, ...s });
  });

  return [...added, ...kept];
}

const signature = (records, fp) => records.map((r) => `${r.id}:${fp(r)}`).sort().join('\n');

/* ---------------- Google Sheets API ---------------- */

async function api(token, path, { method = 'GET', body } = {}) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.ok) return data;

  const message = data.error?.message || `Google Sheets error (${res.status})`;
  if (res.status === 401 || /insufficient authentication scopes/i.test(message)) throw new SheetsAuthError(message);
  const err = new Error(message);
  err.status = res.status;
  if (/has not been used|is disabled|SERVICE_DISABLED/i.test(message)) err.code = 'api-disabled';
  else if (res.status === 404 || (res.status === 403 && /permission/i.test(message))) err.code = 'not-found';
  throw err;
}

const range = (tab, cells = '') => `'${tab}'${cells ? `!${cells}` : ''}`;

// Changes when payment modes or category lists change, so the sheet's dropdowns get refreshed
export const modesHash = (modes) =>
  JSON.stringify([modes.map((m) => `${m.name}:${m.card}`), COLLECTIONS.map((c) => c.columns.map((col) => col.options ?? []))]);

function listRule(values) {
  return { condition: { type: 'ONE_OF_LIST', values: values.map((v) => ({ userEnteredValue: v })) }, strict: false, showCustomUi: true };
}

function formatRequests(tabs, sheetIds) {
  const requests = [];
  tabs.forEach((tab) => {
    const sheetId = sheetIds.get(tab);
    const collection = COLLECTIONS.find((c) => c.tabs.includes(tab));
    requests.push({
      repeatCell: {
        range: { sheetId, startRowIndex: 0, endRowIndex: 1 },
        cell: { userEnteredFormat: { textFormat: { bold: true }, backgroundColor: { red: 0.97, green: 0.91, blue: 0.9 } } },
        fields: 'userEnteredFormat(textFormat,backgroundColor)',
      },
    });
    collection.columns.forEach((c, i) => {
      const cols = { sheetId, startRowIndex: 1, startColumnIndex: i, endColumnIndex: i + 1 };
      if (c.type === DATE) {
        requests.push({ repeatCell: { range: cols, cell: { userEnteredFormat: { numberFormat: { type: 'DATE', pattern: 'yyyy-mm-dd' } } }, fields: 'userEnteredFormat.numberFormat' } });
      } else if (c.type === NUMBER) {
        requests.push({ repeatCell: { range: cols, cell: { userEnteredFormat: { numberFormat: { type: 'NUMBER', pattern: '#,##0.##' } } }, fields: 'userEnteredFormat.numberFormat' } });
      }
      if (c.options) requests.push({ setDataValidation: { range: cols, rule: listRule(c.options) } });
    });
  });
  return requests;
}

function paymentModeRules(sheetIds, modes) {
  const methodIndex = COLLECTIONS[0].columns.findIndex((c) => c.field === 'method');
  return COLLECTIONS[0].tabs.map((tab, i) => ({
    setDataValidation: {
      range: { sheetId: sheetIds.get(tab), startRowIndex: 1, startColumnIndex: methodIndex, endColumnIndex: methodIndex + 1 },
      rule: listRule(modes.filter((m) => (i === 1 ? m.card : !m.card)).map((m) => m.name)),
    },
  }));
}

export async function createSpreadsheet(token, modes) {
  const created = await api(token, '', {
    method: 'POST',
    body: {
      properties: { title: SHEET_TITLE },
      sheets: ALL_TABS.map((title) => ({ properties: { title, gridProperties: { frozenRowCount: 1 } } })),
    },
  });
  const sheetIds = new Map(created.sheets.map((s) => [s.properties.title, s.properties.sheetId]));
  await api(token, `/${created.spreadsheetId}:batchUpdate`, {
    method: 'POST',
    body: { requests: [...formatRequests(ALL_TABS, sheetIds), ...paymentModeRules(sheetIds, modes)] },
  });
  return { spreadsheetId: created.spreadsheetId, url: created.spreadsheetUrl, validationHash: modesHash(modes) };
}

/** Re-creates any tabs the user deleted or renamed, and refreshes payment mode dropdowns when they change. */
async function ensureStructure(token, id, modes, validationHash) {
  const meta = await api(token, `/${id}?fields=sheets.properties(sheetId,title)`);
  const sheetIds = new Map(meta.sheets.map((s) => [s.properties.title, s.properties.sheetId]));
  const missing = ALL_TABS.filter((t) => !sheetIds.has(t));
  if (missing.length) {
    const res = await api(token, `/${id}:batchUpdate`, {
      method: 'POST',
      body: { requests: missing.map((title) => ({ addSheet: { properties: { title, gridProperties: { frozenRowCount: 1 } } } })) },
    });
    res.replies.forEach((r, i) => sheetIds.set(missing[i], r.addSheet.properties.sheetId));
  }
  const hash = modesHash(modes);
  const changed = hash !== validationHash;
  const requests = [...formatRequests(changed ? ALL_TABS : missing, sheetIds), ...(missing.length || changed ? paymentModeRules(sheetIds, modes) : [])];
  if (requests.length) await api(token, `/${id}:batchUpdate`, { method: 'POST', body: { requests } });
  return { created: new Set(missing), validationHash: hash };
}

async function readTabs(token, id) {
  const params = new URLSearchParams({ valueRenderOption: 'UNFORMATTED_VALUE', dateTimeRenderOption: 'SERIAL_NUMBER' });
  ALL_TABS.forEach((t) => params.append('ranges', range(t, 'A1:Z')));
  const res = await api(token, `/${id}/values:batchGet?${params}`);
  return Object.fromEntries(ALL_TABS.map((t, i) => [t, res.valueRanges?.[i]?.values ?? []]));
}

async function writeTabs(token, id, writes) {
  const data = writes.map(({ tab, collection, records, pending, previousRows }) => {
    const width = collection.columns.length;
    const rows = [
      collection.columns.map((c) => c.header),
      ...records.map((r) => collection.columns.map((c) => toCell(c, r[c.field]))),
      ...pending.map((row) => Array.from({ length: width }, (_, i) => row[i] ?? '')),
    ];
    while (rows.length < previousRows) rows.push(Array(width).fill(''));
    return { range: range(tab, 'A1'), values: rows };
  });
  await api(token, `/${id}/values:batchUpdate`, { method: 'POST', body: { valueInputOption: 'USER_ENTERED', data } });
}

/* ---------------- Sync ---------------- */

/**
 * Runs one two-way sync.
 * @param data   { [storageKey]: records[] } current app data
 * @param state  saved sync state ({ spreadsheetId, base, validationHash })
 * @returns      { appUpdates: { [storageKey]: records[] }, base, validationHash, newModes }
 */
export async function syncSheets({ token, state, data, modes }) {
  const id = state.spreadsheetId;
  const { created, validationHash } = await ensureStructure(token, id, modes, state.validationHash);
  const raw = await readTabs(token, id);

  const cardModes = new Set(modes.filter((m) => m.card).map((m) => m.name.toLowerCase()));
  const knownModes = new Set(modes.map((m) => m.name.toLowerCase()));
  const isCard = (method) => cardModes.has(text(method).toLowerCase());
  const newModes = [];

  const appUpdates = {};
  const base = {};
  const writes = [];

  COLLECTIONS.forEach((collection) => {
    const fp = (r) => fingerprint(collection, r);
    const seenIds = new Set();
    const keepIds = new Set();
    const parsedTabs = {};
    let sheetRecords = [];
    // A missing or completely empty tab is treated as a fresh start, never as "delete everything"
    let reset = false;

    collection.tabs.forEach((tab, tabIndex) => {
      const values = raw[tab];
      if (created.has(tab) || values.length === 0) reset = true;
      const parsed = parseTab(collection, values, seenIds);
      parsed.signature = signature(parsed.records, fp);
      parsed.previousRows = values.length;

      if (collection.id === 'expenses' && tabIndex === 1) {
        parsed.records.forEach((r) => {
          if (!r.method) r.method = 'Credit card';
          // A payment mode typed on the credit-card tab that Bloom doesn't know yet becomes a card mode
          if (!knownModes.has(r.method.toLowerCase())) {
            knownModes.add(r.method.toLowerCase());
            cardModes.add(r.method.toLowerCase());
            newModes.push({ name: r.method, card: true });
          }
        });
      }
      parsed.pendingIds.forEach((pid) => keepIds.add(pid));
      parsedTabs[tab] = parsed;
      sheetRecords = sheetRecords.concat(parsed.records);
    });

    const appRecords = data[collection.key] || [];
    const merged = mergeRecords({ app: appRecords, sheet: sheetRecords, base: reset ? {} : state.base?.[collection.id] || {}, fp, keepIds });
    if (signature(merged, fp) !== signature(appRecords, fp)) appUpdates[collection.key] = merged;
    base[collection.id] = Object.fromEntries(merged.map((r) => [r.id, fp(r)]));

    collection.tabs.forEach((tab, tabIndex) => {
      const parsed = parsedTabs[tab];
      const records = merged
        .filter((r) => !keepIds.has(r.id))
        .filter((r) => (collection.id === 'expenses' ? isCard(r.method) === (tabIndex === 1) : true))
        .sort((a, b) => collection.sortKey(b).localeCompare(collection.sortKey(a)));
      if (parsed.missingIds || !parsed.headerOk || signature(records, fp) !== parsed.signature) {
        writes.push({ tab, collection, records, pending: parsed.pending, previousRows: parsed.previousRows });
      }
    });
  });

  if (writes.length) await writeTabs(token, id, writes);
  return { appUpdates, base, validationHash, newModes };
}
