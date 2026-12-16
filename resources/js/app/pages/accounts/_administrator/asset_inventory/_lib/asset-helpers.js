import { formatDate, toOptions } from "./approval-helpers";

// Imported records can hold a value that is not in a fixed list; keep it selectable so an edit does not blank it.
export const optionsWith = (values, current) =>
    toOptions(current && !values.includes(current) ? [current, ...values] : values);

// Where each inventory category is managed. Used by the combined Devices list to open the right page.
export const CATEGORY_PAGES = {
    devices: "/accounts/administrator/asset_inventory/devices",
    system_units: "/accounts/administrator/asset_inventory/system_unit",
    monitors: "/accounts/administrator/asset_inventory/monitors",
    peripherals: "/accounts/administrator/asset_inventory/peripherals",
    parts: "/accounts/administrator/asset_inventory/parts_and_accessories",
    other_assets: "/accounts/administrator/asset_inventory/other_assets",
};

export const ASSET_CONDITIONS = ["Brandnew", "Second Hand"];
export const ASSET_NATURES = ["Dedicated", "Shared"];

export const ASSET_FIELD_LABELS = {
    assetTag: "Asset tag",
    serialNumber: "Serial number",
    price: "Price",
    purchaseDate: "Purchase date",
    account: "Account",
    condition: "Condition",
    nature: "Nature",
    status: "Status",
    availability: "Availability",
    location: "Location",
    site: "Site",
    station: "Station",
    issuedTo: "Issued to",
    receivedBy: "Received by",
    notes: "Notes",
};

export const optionalText = (value) => {
    const text = String(value ?? "").trim();
    return text || null;
};

export const optionalNumber = (value) => (value === "" || value == null ? null : Number(value));

const peso = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" });
const money = (value) => (value === null || value === undefined ? null : peso.format(value));
const date = (value) => (value ? formatDate(value) : null);

const common = (record) => [
    { label: ASSET_FIELD_LABELS.assetTag, value: record.assetTag || "Untagged" },
    { label: ASSET_FIELD_LABELS.serialNumber, value: record.serialNumber },
];

const purchase = (record) => [
    { label: ASSET_FIELD_LABELS.price, value: money(record.price) },
    { label: ASSET_FIELD_LABELS.purchaseDate, value: date(record.purchaseDate) },
    { label: ASSET_FIELD_LABELS.account, value: record.account },
];

const place = (record, { legacySite = true, station } = {}) => {
    const fields = [
        { label: ASSET_FIELD_LABELS.location, value: record.locationName || record.location },
        { label: ASSET_FIELD_LABELS.site, value: record.siteName || (legacySite ? record.site : null) },
    ];
    const stationValue = station === undefined ? record.station : station;
    if (stationValue !== undefined) fields.push({ label: ASSET_FIELD_LABELS.station, value: stationValue });
    return fields;
};

const supplementary = (record) => {
    const fields = [];
    if (record.notes !== undefined) fields.push({ label: ASSET_FIELD_LABELS.notes, value: record.notes, wide: true });
    if (record.createdAt !== undefined) fields.push({ label: "Added on", value: date(record.createdAt) });
    return fields;
};

// Stock items have no recipient column of their own; the combined list supplies it from acknowledged issuances.
const recipients = (record) =>
    record.issuedTo === undefined
        ? []
        : [
              { label: ASSET_FIELD_LABELS.issuedTo, value: record.issuedTo },
          ];

const FIELDS = {
    devices: (record) => [
        ...common(record),
        { label: "Device type", value: record.deviceType },
        { label: "Brand", value: record.brand },
        { label: "Model", value: record.model },
        { label: ASSET_FIELD_LABELS.status, value: record.status },
        { label: ASSET_FIELD_LABELS.availability, value: record.availability },
        { label: ASSET_FIELD_LABELS.condition, value: record.condition },
        { label: ASSET_FIELD_LABELS.nature, value: record.nature },
        ...purchase(record),
        ...place(record),
        { label: ASSET_FIELD_LABELS.issuedTo, value: record.issuedTo },
        { label: ASSET_FIELD_LABELS.receivedBy, value: record.receivedBy },
        ...supplementary(record),
    ],
    monitors: (record) => [
        ...common(record),
        { label: "Brand", value: record.brand },
        { label: "Model", value: record.model },
        { label: "Screen size", value: record.screenSize },
        { label: "Monitor type", value: record.monitorType },
        { label: "Resolution", value: record.resolution },
        { label: ASSET_FIELD_LABELS.status, value: record.status },
        { label: ASSET_FIELD_LABELS.availability, value: record.availability },
        { label: ASSET_FIELD_LABELS.condition, value: record.condition },
        { label: ASSET_FIELD_LABELS.nature, value: record.nature },
        ...purchase(record),
        ...place(record, { legacySite: false, station: record.site }),
        { label: ASSET_FIELD_LABELS.issuedTo, value: record.issuedTo },
        { label: ASSET_FIELD_LABELS.receivedBy, value: record.receivedBy },
        ...supplementary(record),
    ],
    peripherals: (record) => [
        ...common(record),
        { label: "Type", value: record.peripheralType },
        { label: "Brand", value: record.brand },
        { label: "Model", value: record.model },
        { label: ASSET_FIELD_LABELS.status, value: record.status },
        { label: ASSET_FIELD_LABELS.condition, value: record.condition },
        { label: "Quantity in stock", value: record.quantity },
        { label: "Low-stock threshold", value: record.lowStockThreshold },
        ...purchase(record),
        ...place(record),
        ...recipients(record),
        { label: "Description", value: record.description, wide: true },
        ...supplementary(record),
    ],
    parts: (record) => [
        ...common(record),
        { label: "Type", value: record.partType },
        { label: "Brand", value: record.brand },
        { label: "Part name", value: record.name },
        { label: ASSET_FIELD_LABELS.status, value: record.status },
        { label: ASSET_FIELD_LABELS.condition, value: record.condition },
        { label: ASSET_FIELD_LABELS.nature, value: record.nature },
        { label: "Quantity in stock", value: record.quantity },
        { label: "Low-stock threshold", value: record.lowStockThreshold },
        ...purchase(record),
        ...place(record),
        ...recipients(record),
        ...supplementary(record),
    ],
    other_assets: (record) => [
        ...common(record),
        { label: "Asset name", value: record.name },
        { label: "Category", value: record.category },
        { label: ASSET_FIELD_LABELS.status, value: record.status },
        { label: ASSET_FIELD_LABELS.condition, value: record.condition },
        { label: ASSET_FIELD_LABELS.nature, value: record.nature },
        ...purchase(record),
        ...place(record),
        { label: "Assigned to", value: record.assignedTo },
        { label: "Details", value: record.details, wide: true },
        ...supplementary(record),
    ],
    system_units: (record) => [
        { label: "Asset tag", value: record.id || "Untagged" },
        { label: "Serial number", value: record.serialNumber },
        { label: "System name", value: record.name },
        { label: "Type", value: record.type },
        { label: "CPU", value: record.cpu },
        { label: "RAM", value: record.ram },
        { label: "Storage", value: record.storage },
        { label: "Operating system", value: record.os },
        { label: ASSET_FIELD_LABELS.status, value: record.status },
        { label: ASSET_FIELD_LABELS.condition, value: record.condition },
        { label: ASSET_FIELD_LABELS.nature, value: record.nature },
        { label: ASSET_FIELD_LABELS.purchaseDate, value: date(record.purchaseDate) },
        { label: ASSET_FIELD_LABELS.account, value: record.account },
        ...place(record),
        { label: ASSET_FIELD_LABELS.issuedTo, value: record.issuedTo },
        ...supplementary(record),
    ],
};

export function getAssetDetailFields(category, record) {
    return record && FIELDS[category] ? FIELDS[category](record) : [];
}
