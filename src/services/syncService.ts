import { CustomerRecord } from '../types/odp';
import { normalizeRecords } from '../utils/odpUtils';

export interface FetchSourceResult {
  ok: boolean;
  records: CustomerRecord[];
  error?: string;
}

export interface AppsScriptResponse {
  ok: boolean;
  status: string;
  message: string;
}

export async function fetchOdpDataSource(
  url: string,
  timeoutMs = 12000
): Promise<FetchSourceResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status} (${response.statusText || 'Gagal memuat'})`);
    }

    const rawText = await response.text();
    const trimmed = rawText.trim();

    if (trimmed.startsWith('<!DOCTYPE') || trimmed.startsWith('<html') || trimmed.startsWith('<')) {
      // Extract clean Google Apps Script error text if present
      const match =
        rawText.match(/class="errorMessage"[^>]*>([\s\S]*?)<\/div>/i) ||
        rawText.match(/<div[^>]*style="[^"]*monospace[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
      const decodedError = match
        ? match[1].replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').trim()
        : 'Server mengembalikan halaman HTML error (bukan JSON).';
      throw new Error(`Error dari Google Apps Script: ${decodedError}`);
    }

    const json = JSON.parse(rawText);
    const records = normalizeRecords(json);

    return {
      ok: true,
      records,
    };
  } catch (err) {
    const message =
      err instanceof Error
        ? err.name === 'AbortError'
          ? 'Permintaan waktu habis (timeout 12 detik).'
          : err.message
        : 'Gagal membaca data dari URL.';
    return {
      ok: false,
      records: [],
      error: message,
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function postAppsScriptSync(
  url: string,
  payload: Record<string, unknown>,
  contentType: 'text/plain' | 'application/json' = 'text/plain',
  timeoutMs = 12000
): Promise<AppsScriptResponse> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': contentType,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Server merespons HTTP ${response.status}`);
    }

    const text = await response.text();
    const trimmed = text.trim();
    if (trimmed.startsWith('<!DOCTYPE') || trimmed.startsWith('<html') || trimmed.startsWith('<')) {
      const match =
        text.match(/class="errorMessage"[^>]*>([\s\S]*?)<\/div>/i) ||
        text.match(/<div[^>]*style="[^"]*monospace[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
      const decoded = match
        ? match[1].replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').trim()
        : 'Fungsi doPost(e) belum tersedia atau error di Google Apps Script.';
      return {
        ok: false,
        status: 'error',
        message: decoded,
      };
    }

    try {
      const parsed = JSON.parse(text) as { status?: string; message?: string };
      return {
        ok: parsed.status === 'success',
        status: parsed.status || 'unknown',
        message: parsed.message || 'Sinkronisasi server berhasil diproses.',
      };
    } catch {
      return {
        ok: false,
        status: 'error',
        message: 'Respons server bukan JSON yang valid.',
      };
    }
  } catch (err) {
    const message =
      err instanceof Error
        ? err.name === 'AbortError'
          ? 'Koneksi ke endpoint timeout.'
          : err.message
        : 'Gagal terhubung ke server Apps Script.';
    return {
      ok: false,
      status: 'error',
      message,
    };
  } finally {
    clearTimeout(timer);
  }
}
