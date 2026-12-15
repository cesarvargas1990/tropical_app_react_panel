import api from "../../../shared/services/api";
import { clearActiveCart } from "../../cart/services/cartService";
import { parseProductNameParts } from "../../../shared/utils/productName";
import {
  readJsonStorage,
  removeStorageKey,
  writeJsonStorage,
} from "../../../shared/services/localStorage";
import { getSessionOwner } from "../../../shared/services/sessionOwner";

const LATEST_SALES_CACHE_KEY = "tropical.latestSales.cache.v1";
const PENDING_SALES_KEY = "tropical.pendingSales.queue.v1";
const SALES_EVENT_NAME = "tropical-offline-sales-updated";
const MAX_LATEST_SALES = 30;
const SALES_TIME_ZONE = "America/Bogota";
const SALES_TIME_ZONE_UTC_OFFSET_MINUTES = -300;
let syncPendingSalesPromise = null;

function dispatchSalesUpdate() {
  if (typeof window === "undefined") {
    return;
  }

  window.dispatchEvent(new CustomEvent(SALES_EVENT_NAME));
}

function buildPendingSaleId() {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return `pending-${globalThis.crypto.randomUUID()}`;
  }

  if (typeof globalThis.crypto?.getRandomValues === "function") {
    const bytes = new Uint8Array(16);
    globalThis.crypto.getRandomValues(bytes);
    const randomHex = Array.from(bytes, (value) =>
      value.toString(16).padStart(2, "0"),
    ).join("");

    return `pending-${randomHex}`;
  }

  return `pending-${Date.now()}`;
}

function normalizeQuantity(value) {
  return Number(value ?? 0);
}

function parseSalesTimeZoneTimestamp(value) {
  const match = String(value ?? "")
    .trim()
    .match(/^(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})(?::(\d{2}))?$/);

  if (!match) {
    return null;
  }

  const [, year, month, day, hour, minute, second = "0"] = match;
  return (
    Date.UTC(
      Number(year),
      Number(month) - 1,
      Number(day),
      Number(hour),
      Number(minute),
      Number(second),
    ) -
    SALES_TIME_ZONE_UTC_OFFSET_MINUTES * 60 * 1000
  );
}

function normalizeDate(value) {
  if (!value) {
    return formatSaleDate(new Date());
  }

  if (value instanceof Date) {
    return formatSaleDate(value);
  }

  const raw = String(value).trim();
  const salesTimeZoneTimestamp = parseSalesTimeZoneTimestamp(raw);

  if (salesTimeZoneTimestamp !== null) {
    return formatSaleDate(new Date(salesTimeZoneTimestamp));
  }

  if (/^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})\s+(AM|PM)$/i.test(raw)) {
    return raw;
  }

  const nativeValue = Date.parse(raw);
  if (!Number.isNaN(nativeValue)) {
    return formatSaleDate(raw);
  }

  return raw;
}

function parseSaleDate(value) {
  if (!value) {
    return 0;
  }

  if (value instanceof Date) {
    return value.getTime();
  }

  const raw = String(value).trim();
  const salesTimeZoneTimestamp = parseSalesTimeZoneTimestamp(raw);

  if (salesTimeZoneTimestamp !== null) {
    return salesTimeZoneTimestamp;
  }

  const nativeValue = Date.parse(raw);
  if (!Number.isNaN(nativeValue)) {
    return nativeValue;
  }

  const match = raw.match(
    /^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})\s+(AM|PM)$/i,
  );

  if (!match) {
    return 0;
  }

  const [, day, month, year, hourRaw, minute, dayPeriod] = match;
  let hour = Number(hourRaw);

  if (dayPeriod.toUpperCase() === "PM" && hour < 12) {
    hour += 12;
  }

  if (dayPeriod.toUpperCase() === "AM" && hour === 12) {
    hour = 0;
  }

  return Date.UTC(
    Number(year),
    Number(month) - 1,
    Number(day),
    hour,
    Number(minute),
  );
}

function getPendingSales() {
  const pending = readJsonStorage(PENDING_SALES_KEY, []);
  return Array.isArray(pending) ? pending : [];
}

function setPendingSales(items) {
  writeJsonStorage(PENDING_SALES_KEY, items);
  dispatchSalesUpdate();
}

function getLatestSalesCache() {
  const sales = readJsonStorage(LATEST_SALES_CACHE_KEY, []);
  return Array.isArray(sales) ? sales : [];
}

function setLatestSalesCache(sales) {
  writeJsonStorage(LATEST_SALES_CACHE_KEY, sales.slice(0, MAX_LATEST_SALES));
}

function normalizeVisibleSaleRow(row) {
  const parsed = extractFlavorFeatureFromProductName(
    row?.productName ?? row?.flavor ?? "",
  );
  const sortSource = row?.__sortDate ?? row?.fecha_hora ?? row?.date ?? "";
  const salesTimeZoneSortTimestamp = parseSalesTimeZoneTimestamp(sortSource);
  const normalized = {
    ...row,
    machine: row?.machine ?? row?.machineName ?? row?.machineLabel ?? "",
    flavor:
      row?.flavor ??
      parsed.flavor ??
      row?.baseName ??
      row?.productName ??
      "Producto",
    feature: row?.feature ?? parsed.feature ?? "",
    size: row?.size ?? row?.sizeLabel ?? "",
    quantity: normalizeQuantity(row?.quantity),
    date: normalizeDate(row?.date ?? row?.fecha_hora ?? row?.__sortDate ?? ""),
  };

  if (sortSource instanceof Date) {
    normalized.__sortDate = sortSource.toISOString();
  } else if (salesTimeZoneSortTimestamp !== null) {
    normalized.__sortDate = new Date(salesTimeZoneSortTimestamp).toISOString();
  } else if (!Number.isNaN(Date.parse(String(sortSource)))) {
    normalized.__sortDate = new Date(sortSource).toISOString();
  } else {
    normalized.__sortDate = sortSource;
  }

  normalized.__unsynced = row?.__unsynced === true;
  normalized.__offline =
    row?.__offline === true || Number(row?.offline ?? 0) === 1;

  return normalized;
}

function formatSaleDate(value) {
  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: SALES_TIME_ZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).formatToParts(date);

  const valueByType = parts.reduce((acc, part) => {
    if (part.type !== "literal") {
      acc[part.type] = part.value;
    }

    return acc;
  }, {});

  return [
    `${valueByType.day}/${valueByType.month}/${valueByType.year}`,
    `${valueByType.hour}:${valueByType.minute} ${(valueByType.dayPeriod ?? "").toUpperCase()}`.trim(),
  ]
    .filter(Boolean)
    .join(" ");
}

function saleRowIdentity(row) {
  return JSON.stringify([
    row.machine ?? "",
    row.flavor ?? "",
    row.feature ?? "",
    row.size ?? "",
    normalizeQuantity(row.quantity),
    row.date ?? "",
  ]);
}

function saleRowSyncedIdentity(row) {
  const timestamp = parseSaleDate(
    row.__sortDate ?? row.fecha_hora ?? row.date ?? "",
  );
  const minuteBucket = timestamp
    ? Math.floor(timestamp / 60000)
    : (row.date ?? "");

  return JSON.stringify([
    row.flavor ?? "",
    row.feature ?? "",
    row.size ?? "",
    normalizeQuantity(row.quantity),
    minuteBucket,
  ]);
}

function extractFlavorFeatureFromProductName(value) {
  const { flavor, feature } = parseProductNameParts(value);

  return {
    flavor: String(flavor || value || "").trim(),
    feature: String(feature ?? "").trim(),
  };
}

function normalizeSaleItemSnapshot(item) {
  const parsed = extractFlavorFeatureFromProductName(
    item?.productName ?? item?.flavor ?? item?.baseName ?? "",
  );
  return {
    ...item,
    machineName: item?.machineName ?? item?.machine ?? item?.machineLabel ?? "",
    baseName:
      item?.baseName ?? parsed.flavor ?? item?.productName ?? "Producto",
    flavor:
      item?.flavor ??
      parsed.flavor ??
      item?.baseName ??
      item?.productName ??
      "Producto",
    feature: item?.feature ?? parsed.feature ?? "",
    sizeLabel: item?.sizeLabel ?? item?.size ?? "",
  };
}

function toPendingSaleRow(item, sale, options = {}) {
  const normalizedItem = normalizeSaleItemSnapshot(item);
  const isUnsynced = options.unsynced !== false;
  const isOfflineSale = options.offlineSale === true || isUnsynced;

  return {
    id: `${isUnsynced ? "pending" : "synced"}-${sale.id}-${normalizedItem.productMatrixId}-${normalizedItem.size ?? "na"}`,
    machine: normalizedItem.machineName,
    flavor: normalizedItem.flavor,
    feature: normalizedItem.feature,
    size: normalizedItem.sizeLabel,
    quantity: normalizeQuantity(normalizedItem.quantity),
    date: normalizeDate(options.date ?? sale.createdAt),
    __sortDate: options.sortDate ?? sale.createdAt,
    __unsynced: isUnsynced,
    __offline: isOfflineSale,
    __localOrigin: true,
    __pendingSaleId: sale.id,
  };
}

function toPendingRows(queue, options) {
  return sortSalesDesc(
    queue.flatMap((sale) =>
      (sale.items ?? []).map((item) => toPendingSaleRow(item, sale, options)),
    ),
  );
}

function sortSalesDesc(rows) {
  return [...rows].sort((left, right) => {
    const leftTime = parseSaleDate(left.__sortDate ?? left.date ?? "");
    const rightTime = parseSaleDate(right.__sortDate ?? right.date ?? "");

    return rightTime - leftTime;
  });
}

function mergeVisibleSales(serverSales = [], localRows = []) {
  const normalizedServerRows = (
    Array.isArray(serverSales) ? serverSales : []
  ).map(normalizeVisibleSaleRow);
  const normalizedLocalRows = (Array.isArray(localRows) ? localRows : []).map(
    normalizeVisibleSaleRow,
  );
  const serverKeys = new Set(normalizedServerRows.map(saleRowIdentity));
  const serverSyncedKeys = new Set(
    normalizedServerRows.map(saleRowSyncedIdentity),
  );
  const preservedLocalRows = normalizedLocalRows.filter((row) => {
    if (row.__unsynced) {
      return true;
    }

    return (
      !serverKeys.has(saleRowIdentity(row)) &&
      !serverSyncedKeys.has(saleRowSyncedIdentity(row))
    );
  });

  return sortSalesDesc([...preservedLocalRows, ...normalizedServerRows]).slice(
    0,
    MAX_LATEST_SALES,
  );
}

function replaceLocalRows(saleIds, replacementRows = []) {
  const ids = new Set((Array.isArray(saleIds) ? saleIds : []).map(String));
  const existing = getLatestSalesCache().filter(
    (row) => !ids.has(String(row.__pendingSaleId ?? "")),
  );

  setLatestSalesCache(mergeVisibleSales(existing, replacementRows));
  dispatchSalesUpdate();
}

export function cacheLatestSales(sales) {
  const existingLocalRows = getLatestSalesCache().filter(
    (row) => row.__localOrigin,
  );
  setLatestSalesCache(mergeVisibleSales(sales, existingLocalRows));
  dispatchSalesUpdate();
}

export function readCachedLatestSales() {
  const cachedRows = getLatestSalesCache()
    .map(normalizeVisibleSaleRow)
    .filter((row) => !row.__unsynced);

  return mergeSalesWithPending(cachedRows, getPendingSales()).map(
    normalizeVisibleSaleRow,
  );
}

export function mergeSalesWithPending(
  serverSales = [],
  pendingSales = getPendingSales(),
) {
  const pendingRows = toPendingRows(pendingSales);
  const used = new Set(pendingRows.map(saleRowIdentity));

  const mergedServerRows = (Array.isArray(serverSales) ? serverSales : [])
    .map(normalizeVisibleSaleRow)
    .filter((row) => {
      const key = saleRowIdentity(row);
      if (used.has(key)) {
        used.delete(key);
        return false;
      }

      return true;
    });

  return sortSalesDesc([...pendingRows, ...mergedServerRows]).slice(
    0,
    MAX_LATEST_SALES,
  );
}

function prependPendingRowsToCache(sale) {
  replaceLocalRows([sale.id], toPendingRows([sale]));
}

export function queuePendingSale(items, options = {}) {
  const queue = getPendingSales();
  const entry = {
    id: buildPendingSaleId(),
    createdAt: new Date().toISOString(),
    owner: getSessionOwner() || null,
    clearServerCartAfterSync:
      options.clearServerCartAfterSync === true &&
      String(options.deviceId ?? "").trim() !== "",
    deviceId:
      String(options.deviceId ?? "").trim() === ""
        ? null
        : String(options.deviceId),
    items: items.map((item) => ({
      ...normalizeSaleItemSnapshot(item),
      productMatrixId: Number(item.productMatrixId ?? 0),
      unitPrice: Number(item.unitPrice ?? 0),
      quantity: Number(item.quantity ?? 0),
      subtotal: Number(item.subtotal ?? 0),
      machineId: item.machineId ?? null,
      maquinaConfId: item.maquinaConfId ?? null,
      toppings: Number(item.toppings ?? 0),
      delivery: Number(item.delivery ?? 0),
    })),
  };

  const nextQueue = [entry, ...queue];
  setPendingSales(nextQueue);
  prependPendingRowsToCache(entry);

  return entry;
}

export function rememberSaleLocally(items, options = {}) {
  const entry = {
    id: options.id ?? buildPendingSaleId(),
    createdAt: options.createdAt ?? new Date().toISOString(),
    items: (Array.isArray(items) ? items : []).map((item) => ({
      ...normalizeSaleItemSnapshot(item),
      productMatrixId: Number(item.productMatrixId ?? 0),
      quantity: Number(item.quantity ?? 0),
    })),
  };

  replaceLocalRows(
    [entry.id],
    toPendingRows([entry], {
      unsynced: false,
      offlineSale: options.offlineSale === true,
      date: normalizeDate(options.date ?? entry.createdAt),
      sortDate: options.sortDate ?? entry.createdAt,
    }),
  );

  return entry;
}

export async function registerSaleDirect(items, options = {}) {
  const response = await api.post(
    "/api/sales",
    options.offline
      ? {
          offline: true,
          items: items.map((item) => ({
            productMatrixId: Number(item.productMatrixId ?? 0),
            unitPrice: Number(item.unitPrice ?? 0),
            quantity: Number(item.quantity ?? 0),
            subtotal: Number(item.subtotal ?? 0),
            machineId: item.machineId ?? null,
            maquinaConfId: item.maquinaConfId ?? null,
            toppings: Number(item.toppings ?? 0),
            delivery: Number(item.delivery ?? 0),
          })),
        }
      : items.map((item) => ({
          productMatrixId: Number(item.productMatrixId ?? 0),
          unitPrice: Number(item.unitPrice ?? 0),
          quantity: Number(item.quantity ?? 0),
          subtotal: Number(item.subtotal ?? 0),
          machineId: item.machineId ?? null,
          maquinaConfId: item.maquinaConfId ?? null,
          toppings: Number(item.toppings ?? 0),
          delivery: Number(item.delivery ?? 0),
        })),
  );

  return response.data;
}

// Las ventas guardadas antes de registrar dueño quedan para la sesión actual.
function claimUnownedSales() {
  const owner = getSessionOwner();
  const queue = getPendingSales();

  if (!owner || queue.every((sale) => sale.owner)) {
    return queue;
  }

  const claimed = queue.map((sale) => (sale.owner ? sale : { ...sale, owner }));
  setPendingSales(claimed);
  return claimed;
}

// Cada venta sin conexión la envía solo quien la hizo.
function belongsToSession(sale) {
  return !sale.owner || sale.owner === getSessionOwner();
}

export async function syncPendingSales() {
  if (syncPendingSalesPromise) {
    return syncPendingSalesPromise;
  }

  syncPendingSalesPromise = (async () => {
    const queue = claimUnownedSales();

    if (!queue.length) {
      return { synced: 0, remaining: 0 };
    }

    let synced = 0;
    const syncedSales = [];

    for (const sale of queue) {
      if (!belongsToSession(sale)) {
        continue;
      }

      try {
        await registerSaleDirect(sale.items ?? [], { offline: true });

        if (sale.clearServerCartAfterSync && sale.deviceId) {
          try {
            await clearActiveCart({ deviceId: sale.deviceId });
          } catch (error) {
            console.warn(
              "No se pudo limpiar el carrito del servidor tras sincronizar venta offline",
              error,
            );
          }
        }

        synced += 1;
        syncedSales.push(sale);
      } catch {
        // Queda en la cola para el próximo intento.
      }
    }

    // Se relee la cola para no perder ventas guardadas mientras se enviaba.
    const syncedIds = new Set(syncedSales.map((sale) => sale.id));
    const remaining = getPendingSales().filter(
      (sale) => !syncedIds.has(sale.id),
    );

    if (remaining.length) {
      setPendingSales(remaining);
    } else {
      removeStorageKey(PENDING_SALES_KEY);
      dispatchSalesUpdate();
    }

    if (syncedSales.length) {
      const syncedAt = new Date();
      const syncedRows = toPendingRows(syncedSales, {
        unsynced: false,
        offlineSale: true,
        date: formatSaleDate(syncedAt),
        sortDate: syncedAt.toISOString(),
      });

      replaceLocalRows(
        syncedSales.map((sale) => sale.id),
        syncedRows,
      );
    }

    return {
      synced,
      remaining: remaining.length,
    };
  })().finally(() => {
    syncPendingSalesPromise = null;
  });

  return syncPendingSalesPromise;
}

export function getSalesEventName() {
  return SALES_EVENT_NAME;
}
