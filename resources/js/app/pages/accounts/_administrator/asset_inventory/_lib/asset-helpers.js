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

const peso = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" });
const money = (value) => (value === null || value === undefined ? null : peso.format(value));
const date = (value) => (value ? formatDate(value) : null);

const common = (record) => [
    { label: "Asset tag", value: record.assetTag },
    { label: "Serial number", value: record.serialNumber },
];

const purchase = (record) => [
    { label: "Price", value: money(record.price) },
    { label: "Purchase date", value: date(record.purchaseDate) },
    { label: "Account", value: record.account },
];

const place = (record) => [
    { label: "Location", value: record.location },
    { label: "Site", value: record.site },
    { label: "Notes", value: record.notes, wide: true },
    { label: "Added on", value: date(record.createdAt) },
];

// Stock items have no recipient column of their own; the combined list supplies it from acknowledged issuances.
const recipients = (record) =>
    record.issuedTo === undefined
        ? []
        : [
              { label: "Issued to", value: record.issuedTo },
              { label: "Received by", value: record.receivedBy },
          ];

const FIELDS = {
    devices: (record) => [
        ...common(record),
        { label: "Device type", value: record.deviceType },
        { label: "Brand", value: record.brand },
        { label: "Model", value: record.model },
        { label: "Status", value: record.status },
        { label: "Availability", value: record.availability },
        { label: "Condition", value: record.condition },
        { label: "Nature", value: record.nature },
        ...purchase(record),
        { label: "Issued to", value: record.issuedTo },
        { label: "Received by", value: record.receivedBy },
        ...place(record),
    ],
    monitors: (record) => [
        ...common(record),
        { label: "Brand", value: record.brand },
        { label: "Model", value: record.model },
        { label: "Screen size", value: record.screenSize },
        { label: "Resolution", value: record.resolution },
        { label: "Monitor type", value: record.monitorType },
        { label: "Status", value: record.status },
        { label: "Availability", value: record.availability },
        { label: "Condition", value: record.condition },
        { label: "Nature", value: record.nature },
        ...purchase(record),
        { label: "Issued to", value: record.issuedTo },
        { label: "Received by", value: record.receivedBy },
        ...place(record),
    ],
    peripherals: (record) => [
        ...common(record),
        { label: "Type", value: record.peripheralType },
        { label: "Brand", value: record.brand },
        { label: "Model", value: record.model },
        { label: "Quantity in stock", value: record.quantity },
        { label: "Low-stock threshold", value: record.lowStockThreshold },
        { label: "Status", value: record.status },
        { label: "Condition", value: record.condition },
        ...purchase(record),
        ...recipients(record),
        { label: "Description", value: record.description, wide: true },
        ...place(record),
    ],
    parts: (record) => [
        ...common(record),
        { label: "Part name", value: record.name },
        { label: "Brand", value: record.brand },
        { label: "Type", value: record.partType },
        { label: "Quantity in stock", value: record.quantity },
        { label: "Low-stock threshold", value: record.lowStockThreshold },
        { label: "Status", value: record.status },
        { label: "Condition", value: record.condition },
        { label: "Nature", value: record.nature },
        ...purchase(record),
        ...recipients(record),
        ...place(record),
    ],
    other_assets: (record) => [
        ...common(record),
        { label: "Asset name", value: record.name },
        { label: "Category", value: record.category },
        { label: "Status", value: record.status },
        { label: "Condition", value: record.condition },
        { label: "Nature", value: record.nature },
        ...purchase(record),
        { label: "Assigned to", value: record.assignedTo },
        { label: "Details", value: record.details, wide: true },
        ...place(record),
    ],
    system_units: (record) => [
        { label: "Asset tag", value: record.id },
        { label: "Serial number", value: record.serialNumber },
        { label: "System name", value: record.name },
        { label: "Type", value: record.type },
        { label: "CPU", value: record.cpu },
        { label: "RAM", value: record.ram },
        { label: "Storage", value: record.storage },
        { label: "Operating system", value: record.os },
        { label: "Status", value: record.status },
        { label: "Condition", value: record.condition },
        { label: "Nature", value: record.nature },
        { label: "Purchase date", value: date(record.purchaseDate) },
        { label: "Account", value: record.account },
        { label: "Location", value: record.location },
        { label: "Station", value: record.station },
        { label: "Added on", value: date(record.createdAt) },
    ],
};

export function getAssetDetailFields(category, record) {
    return record && FIELDS[category] ? FIELDS[category](record) : [];
}
