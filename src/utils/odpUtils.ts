import {
  CustomerRecord,
  CustomerStatus,
  DpSummary,
  GlobalStats,
  PortDuplicateGroup,
  SnDuplicateGroup,
} from '../types/odp';

export const TOTAL_PORTS_PER_ODP = 16;
export const ALMOST_FULL_THRESHOLD = 13;

export const DEFAULT_APPS_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbwOHhJx-8FZ1WQajr6AHhWwq8BVNo6O7t6qXro9SRAtCj_ylTPdji_tnRVjBozinWry_Q/exec';

export const DEFAULT_DATA_SOURCE_URL =
  'https://script.google.com/macros/s/AKfycbwOHhJx-8FZ1WQajr6AHhWwq8BVNo6O7t6qXro9SRAtCj_ylTPdji_tnRVjBozinWry_Q/exec';

export const FALLBACK_LOCAL_DATA_URL = '/data.json';

export const PRESET_LAYANAN = [
  'BIZNET HOME INTERNET 0D',
  'BIZNET HOME INTERNET 1D',
  'BIZNET HOME INTERNET 2D',
  'BIZNET HOME INTERNET 3D',
  'BIZNET METRONET 1D',
];

export function parsePortNumber(rawPort: string): number {
  const cleaned = String(rawPort ?? '').trim();
  if (!cleaned) return NaN;
  if (cleaned.includes('.')) {
    const parts = cleaned.split('.');
    const portPart = parseInt(parts[parts.length - 1], 10);
    return portPart;
  }
  return parseInt(cleaned, 10);
}

export function generateRecordId(): string {
  return `odp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function getField(obj: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    if (obj[key] !== undefined && obj[key] !== null && String(obj[key]).trim() !== '') {
      return String(obj[key]).trim();
    }
  }
  // Fallback case-insensitive match
  const lowerMap = new Map<string, unknown>();
  for (const [k, v] of Object.entries(obj)) {
    lowerMap.set(k.toLowerCase().trim(), v);
  }
  for (const key of keys) {
    const val = lowerMap.get(key.toLowerCase().trim());
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      return String(val).trim();
    }
  }
  return '';
}

export function normalizeStatus(raw: string): CustomerStatus {
  const upper = raw.toUpperCase().trim();
  if (upper === 'TERMINATED' || upper === 'TERMINATE' || upper === 'NONACTIVE' || upper === 'INACTIVE') {
    return 'TERMINATED';
  }
  return 'ACTIVE';
}

export function normalizeRecords(rawData: unknown): CustomerRecord[] {
  if (!Array.isArray(rawData)) {
    // Some APIs wrap records inside { data: [...] } or { records: [...] }
    if (rawData && typeof rawData === 'object') {
      const candidate =
        (rawData as Record<string, unknown>).data ??
        (rawData as Record<string, unknown>).records ??
        (rawData as Record<string, unknown>).items;
      if (Array.isArray(candidate)) {
        return normalizeRecords(candidate);
      }
    }
    return [];
  }

  // Handle 2D array directly from Google Apps Script sheet.getDataRange().getValues()
  if (rawData.length >= 2 && Array.isArray(rawData[0])) {
    const headers = (rawData[0] as unknown[]).map((h, idx) => {
      const raw = String(h ?? '').trim();
      if (idx === 0 && (raw === '' || !Number.isNaN(Number(raw)))) {
        return 'BP_FULLNAME';
      }
      return raw;
    });
    const rowObjects = rawData
      .slice(1)
      .map((row, idx) => ({ row, sheetRow: idx + 2 }))
      .filter(
        ({ row }) =>
          Array.isArray(row) && row.some((cell) => String(cell ?? '').trim() !== '')
      )
      .map(({ row, sheetRow }) => {
        const obj: Record<string, unknown> = { _sheetRow: sheetRow };
        headers.forEach((header, idx) => {
          if (header) obj[header] = row[idx] ?? '';
        });
        return obj;
      });
    return normalizeRecords(rowObjects);
  }

  return rawData
    .filter(
      (item): item is Record<string, unknown> =>
        item !== null && typeof item === 'object' && !Array.isArray(item)
    )
    .map((item) => {
      const namaKe2Raw = getField(item, ['NAMA_KE_2', 'nama_ke_2', 'NAMA KE 2']);
      const bpFullname =
        getField(item, ['BP_FULLNAME', 'BP FULLNAME', 'bp_fullname', 'nama', 'name']) ||
        namaKe2Raw;
      const statusRaw = getField(item, ['STATUS', 'status']);
      const kodeDp = getField(item, ['Kode DP', 'KODE DP', 'kode_dp', 'kodeDp', 'DP']);
      const portDp = getField(item, ['Port DP', 'PORT DP', 'port_dp', 'portDp', 'port']);
      const panjangKabel = getField(item, ['Panjang Kabel', 'PANJANG KABEL', 'panjang_kabel', 'kabel']);
      const layanan = getField(item, ['Layanan', 'LAYANAN', 'layanan', 'service']);
      const tiangListrik = getField(item, ['Tiang Listrik', 'TIANG LISTRIK', 'tiang_listrik', 'tiang']);
      const tiangProvider = getField(item, ['Tiang Provider', 'TIANG PROVIDER', 'tiang_provider']);
      const namaKe2 = namaKe2Raw || bpFullname;
      const ord = getField(item, ['ORD', 'ord']);
      const noSia = getField(item, ['NO_SIA', 'No. SIA', 'no_sia', 'NO SIA']);
      const noSn = getField(item, ['NO_SN', 'No. SN', 'no_sn', 'NO SN']);
      const rawSheetRow = item._sheetRow;
      const parsedSheetRow =
        typeof rawSheetRow === 'number'
          ? rawSheetRow
          : typeof rawSheetRow === 'string' && rawSheetRow !== ''
          ? parseInt(rawSheetRow, 10)
          : undefined;

      return {
        _id: getField(item, ['_id', 'id']) || generateRecordId(),
        _sheetRow: Number.isFinite(parsedSheetRow) ? parsedSheetRow : undefined,
        BP_FULLNAME: bpFullname || 'TANPA NAMA',
        STATUS: normalizeStatus(statusRaw),
        NAMA_KE_2: namaKe2,
        ORD: ord,
        NO_SIA: noSia,
        NO_SN: noSn,
        'Kode DP': kodeDp,
        'Port DP': portDp,
        'Panjang Kabel': panjangKabel.replace(/[^\d.]/g, '') || '0',
        Layanan: layanan || 'BIZNET HOME INTERNET 0D',
        'Tiang Listrik': tiangListrik || '-',
        'Tiang Provider': tiangProvider || '',
      };
    });
}

export function computeDpSummaries(records: CustomerRecord[]): {
  dpList: DpSummary[];
  duplicates: PortDuplicateGroup[];
  snDuplicates: SnDuplicateGroup[];
  reuseHistory: PortDuplicateGroup[];
  global: GlobalStats;
} {
  const dpMap = new Map<string, DpSummary>();
  const snMap = new Map<string, CustomerRecord[]>();
  const layananCounts: Record<string, number> = {};
  let activeCustomers = 0;
  let terminatedCustomers = 0;
  let totalCableMeters = 0;

  for (const rec of records) {
    const dpCode = rec['Kode DP']?.trim();
    const cable = parseFloat(rec['Panjang Kabel']) || 0;
    totalCableMeters += cable;

    if (rec.STATUS === 'ACTIVE') {
      activeCustomers++;
    } else {
      terminatedCustomers++;
    }

    const snNorm = (rec.NO_SN ?? '').trim().toUpperCase();
    if (snNorm && snNorm !== '-' && snNorm !== '0') {
      const list = snMap.get(snNorm);
      if (list) {
        list.push(rec);
      } else {
        snMap.set(snNorm, [rec]);
      }
    }

    const svc = rec.Layanan?.trim() || 'Lainnya';
    layananCounts[svc] = (layananCounts[svc] || 0) + 1;

    if (!dpCode) continue;

    let entry = dpMap.get(dpCode);
    if (!entry) {
      entry = {
        kodeDp: dpCode,
        active: 0,
        terminated: 0,
        usedPorts: 0,
        reclaimablePorts: 0,
        availablePorts: TOTAL_PORTS_PER_ODP,
        totalCableLength: 0,
        avgCableLength: 0,
        dominantTiang: '-',
        tiangCounts: {},
        portMap: {},
        activePortMap: {},
        terminatedHistoryMap: {},
        portRecordsMap: {},
        customers: [],
      };
      dpMap.set(dpCode, entry);
    }

    if (rec.STATUS === 'ACTIVE') {
      entry.active++;
    } else {
      entry.terminated++;
    }

    entry.totalCableLength += cable;
    entry.customers.push(rec);

    const portNum = parsePortNumber(rec['Port DP']);
    if (!Number.isNaN(portNum) && portNum >= 1 && portNum <= TOTAL_PORTS_PER_ODP) {
      if (!entry.portRecordsMap[portNum]) {
        entry.portRecordsMap[portNum] = [];
      }
      entry.portRecordsMap[portNum].push(rec);

      if (rec.STATUS === 'ACTIVE') {
        entry.activePortMap[portNum] = rec;
        entry.portMap[portNum] = rec;
      } else {
        if (!entry.terminatedHistoryMap[portNum]) {
          entry.terminatedHistoryMap[portNum] = [];
        }
        entry.terminatedHistoryMap[portNum].push(rec);
        if (!entry.portMap[portNum]) {
          entry.portMap[portNum] = rec;
        }
      }
    }

    const tiang = rec['Tiang Listrik']?.trim();
    if (tiang && tiang !== '-') {
      entry.tiangCounts[tiang] = (entry.tiangCounts[tiang] || 0) + 1;
    }
  }

  let fullOdp = 0;
  let almostFullOdp = 0;
  let availableOdp = 0;
  let reclaimablePortTotal = 0;
  const duplicates: PortDuplicateGroup[] = [];
  const reuseHistory: PortDuplicateGroup[] = [];

  const dpList = Array.from(dpMap.values()).map((entry) => {
    const count = entry.customers.length;
    // Only ports with an ACTIVE customer count as physically occupied;
    // TERMINATED-only ports are reusable (kosong bekas terminasi).
    const activePortCount = Object.keys(entry.activePortMap).length;
    const reclaimableCount = Object.keys(entry.terminatedHistoryMap).filter(
      (p) => !entry.activePortMap[Number(p)]
    ).length;

    entry.usedPorts = activePortCount;
    entry.reclaimablePorts = reclaimableCount;
    entry.availablePorts = Math.max(0, TOTAL_PORTS_PER_ODP - activePortCount);
    entry.avgCableLength = count > 0 ? Math.round(entry.totalCableLength / count) : 0;
    reclaimablePortTotal += reclaimableCount;

    let topTiang = '-';
    let topCount = 0;
    for (const [tiang, c] of Object.entries(entry.tiangCounts)) {
      if (c > topCount) {
        topCount = c;
        topTiang = tiang;
      }
    }
    entry.dominantTiang = topTiang;

    if (entry.usedPorts >= TOTAL_PORTS_PER_ODP) {
      fullOdp++;
    } else {
      availableOdp++;
      if (entry.usedPorts >= ALMOST_FULL_THRESHOLD) {
        almostFullOdp++;
      }
    }

    // Separate genuine ACTIVE double ports (>=2 ACTIVE on same DP+Port)
    // from normal reuse / terminated history on same port
    for (const [portKey, portRecords] of Object.entries(entry.portRecordsMap)) {
      if (portRecords.length > 1) {
        const portNumber = Number(portKey);
        const activeCount = portRecords.filter((r) => r.STATUS === 'ACTIVE').length;
        const terminatedCount = portRecords.length - activeCount;
        const group: PortDuplicateGroup = {
          key: `${entry.kodeDp}__${portNumber}`,
          kodeDp: entry.kodeDp,
          portNumber,
          records: portRecords,
          activeCount,
          terminatedCount,
          severity: activeCount >= 2 ? 'critical' : 'warning',
        };
        if (activeCount >= 2) {
          duplicates.push(group);
        } else {
          reuseHistory.push(group);
        }
      }
    }

    return entry;
  });

  dpList.sort((a, b) => a.kodeDp.localeCompare(b.kodeDp));
  const sortGroups = (a: PortDuplicateGroup, b: PortDuplicateGroup) => {
    if (a.kodeDp !== b.kodeDp) return a.kodeDp.localeCompare(b.kodeDp);
    return a.portNumber - b.portNumber;
  };
  duplicates.sort(sortGroups);
  reuseHistory.sort(sortGroups);

  const snDuplicates: SnDuplicateGroup[] = [];
  for (const [sn, snRecords] of snMap.entries()) {
    const activeCount = snRecords.filter((r) => r.STATUS === 'ACTIVE').length;
    if (activeCount >= 2) {
      snDuplicates.push({
        sn,
        records: snRecords,
        activeCount,
        terminatedCount: snRecords.length - activeCount,
      });
    }
  }
  snDuplicates.sort((a, b) => b.activeCount - a.activeCount || a.sn.localeCompare(b.sn));

  return {
    dpList,
    duplicates,
    snDuplicates,
    reuseHistory,
    global: {
      totalOdp: dpList.length,
      fullOdp,
      almostFullOdp,
      availableOdp,
      totalCustomers: records.length,
      activeCustomers,
      terminatedCustomers,
      reclaimablePortTotal,
      totalCableMeters,
      totalPortsCapacity: dpList.length * TOTAL_PORTS_PER_ODP,
      duplicatePortCount: duplicates.length,
      duplicateSnCount: snDuplicates.length,
      criticalDuplicateCount: duplicates.length + snDuplicates.length,
      layananCounts,
    },
  };
}

export function parseCsvText(csvText: string): Record<string, string>[] {
  const lines: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const char = csvText[i];
    const next = csvText[i + 1];

    if (char === '"') {
      if (inQuotes && next === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if ((char === '\n' || char === '\r') && !inQuotes) {
      if (char === '\r' && next === '\n') i++;
      if (current.trim().length > 0) lines.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  if (current.trim().length > 0) lines.push(current);
  if (lines.length < 2) return [];

  const splitRow = (row: string): string[] => {
    const cells: string[] = [];
    let cell = '';
    let quoted = false;
    for (let i = 0; i < row.length; i++) {
      const ch = row[i];
      const nxt = row[i + 1];
      if (ch === '"') {
        if (quoted && nxt === '"') {
          cell += '"';
          i++;
        } else {
          quoted = !quoted;
        }
      } else if (ch === ',' && !quoted) {
        cells.push(cell.trim());
        cell = '';
      } else {
        cell += ch;
      }
    }
    cells.push(cell.trim());
    return cells;
  };

  const headers = splitRow(lines[0]);
  return lines.slice(1).map((line) => {
    const values = splitRow(line);
    const rowObj: Record<string, string> = {};
    headers.forEach((header, idx) => {
      rowObj[header] = values[idx] ?? '';
    });
    return rowObj;
  });
}

export function exportToCsv(records: CustomerRecord[], filename = 'odp_biznet_export.csv'): void {
  const headers = [
    'BP_FULLNAME',
    'STATUS',
    'Kode DP',
    'Port DP',
    'Layanan',
    'Panjang Kabel',
    'Tiang Listrik',
    'ORD',
    'NO_SIA',
    'NO_SN',
  ];

  const escapeCsv = (val: string) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = records.map((rec) =>
    [
      rec.BP_FULLNAME,
      rec.STATUS,
      rec['Kode DP'],
      rec['Port DP'],
      rec.Layanan,
      rec['Panjang Kabel'],
      rec['Tiang Listrik'],
      rec.ORD ?? '',
      rec.NO_SIA ?? '',
      rec.NO_SN ?? '',
    ]
      .map(escapeCsv)
      .join(',')
  );

  const csvContent = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportToJson(records: CustomerRecord[], filename = 'odp_biznet_export.json'): void {
  const cleanRecords = records.map(({ _id: _omit, _sheetRow: _omitRow, ...rest }) => rest);
  const blob = new Blob([JSON.stringify(cleanRecords, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const APPS_SCRIPT_FULL_CODE = `function doGet(e) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  const data = sheet.getDataRange().getValues();
  const jsonData = JSON.stringify(data);
  const callback = e && e.parameter ? e.parameter.callback : null;

  if (callback) {
    return ContentService
      .createTextOutput(callback + '(' + jsonData + ');')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService
    .createTextOutput(jsonData)
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
    const body = JSON.parse(e.postData.contents);
    const action = body.action;
    const rows = sheet.getDataRange().getValues();

    function findTargetRow() {
      const reqRow = Number(body.sheetRow);
      if (reqRow >= 2 && reqRow <= rows.length) {
        const rowName = String(rows[reqRow - 1][0] || '').trim().toUpperCase();
        const matchOld = String(body.oldName || body.name || '').trim().toUpperCase();
        if (!matchOld || rowName === matchOld) return reqRow;
      }
      const targetName = String(body.oldName || body.name || '').trim().toUpperCase();
      const targetDp = String(body.oldKodeDp || body.kode_dp || '').trim().toUpperCase();
      const targetPort = String(body.oldPortDp || body.port_dp || '').trim();
      for (var i = 1; i < rows.length; i++) {
        var rName = String(rows[i][0] || '').trim().toUpperCase();
        var rDp = String(rows[i][6] || '').trim().toUpperCase();
        var rPort = String(rows[i][7] || '').trim();
        if (rName === targetName && (!targetDp || rDp === targetDp) && (!targetPort || rPort === targetPort)) {
          return i + 1;
        }
      }
      for (var j = 1; j < rows.length; j++) {
        if (String(rows[j][0] || '').trim().toUpperCase() === targetName) return j + 1;
      }
      return -1;
    }

    if (action === 'addCustomer') {
      sheet.appendRow([
        body.bp_fullname || '',
        body.status || 'ACTIVE',
        body.nama_ke_2 || body.bp_fullname || '',
        body.ord || '',
        body.no_sia || '',
        body.no_sn || '',
        body.kode_dp || '',
        body.port_dp || '',
        body.panjang_kabel ? body.panjang_kabel + ' M' : '',
        body.layanan || '',
        body.tiang_provider || '',
        body.tiang_listrik || ''
      ]);
      return jsonRes('success', 'Pelanggan baru berhasil ditambahkan ke Sheet.');
    }

    if (action === 'updateCustomer') {
      const rowNum = findTargetRow();
      if (rowNum === -1) return jsonRes('error', 'Baris pelanggan tidak ditemukan di Sheet.');
      const existing = rows[rowNum - 1];
      sheet.getRange(rowNum, 1, 1, 12).setValues([[
        body.bp_fullname || existing[0],
        body.status || existing[1],
        body.nama_ke_2 || body.bp_fullname || existing[2],
        body.ord !== undefined ? body.ord : existing[3],
        body.no_sia !== undefined ? body.no_sia : existing[4],
        body.no_sn !== undefined ? body.no_sn : existing[5],
        body.kode_dp || existing[6],
        body.port_dp || existing[7],
        body.panjang_kabel ? body.panjang_kabel + ' M' : existing[8],
        body.layanan || existing[9],
        body.tiang_provider !== undefined ? body.tiang_provider : existing[10],
        body.tiang_listrik || existing[11]
      ]]);
      return jsonRes('success', 'Data pelanggan di Sheet (baris #' + rowNum + ') berhasil diperbarui.');
    }

    if (action === 'updateStatus') {
      const rowNum = findTargetRow();
      if (rowNum === -1) return jsonRes('error', 'Nama pelanggan tidak ditemukan di Sheet.');
      sheet.getRange(rowNum, 2).setValue(body.newStatus);
      return jsonRes('success', 'Status di Sheet (baris #' + rowNum + ') diubah ke ' + body.newStatus + '.');
    }

    if (action === 'deleteCustomer') {
      const rowNum = findTargetRow();
      if (rowNum === -1) return jsonRes('error', 'Baris pelanggan tidak ditemukan di Sheet.');
      sheet.deleteRow(rowNum);
      return jsonRes('success', 'Baris #' + rowNum + ' berhasil dihapus dari Sheet.');
    }

    return jsonRes('error', 'Action tidak dikenali: ' + action);
  } catch (err) {
    return jsonRes('error', err.toString());
  }
}

function jsonRes(status, message) {
  return ContentService
    .createTextOutput(JSON.stringify({ status: status, message: message }))
    .setMimeType(ContentService.MimeType.JSON);
}`;
