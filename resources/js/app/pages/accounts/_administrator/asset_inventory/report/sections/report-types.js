import {
    Archive, ClipboardList, CornerUpLeft, Cpu, FileCheck, Keyboard,
    Laptop, Monitor, Package, ShoppingCart,
} from "lucide-react";

// Keys match the report types returned by the reports API.
export const reportGroups = [
    {
        name: "Inventory",
        color: "bg-teal-50 text-teal-700",
        reports: [
            {
                key: "devices", title: "Devices", icon: Laptop,
                description: "Laptops, desktops, tablets, and phones with status, assignment, and cost.",
            },
            {
                key: "system_units", title: "System Units", icon: Cpu,
                description: "Desktop CPUs by spec, operating system, and assignment.",
            },
            {
                key: "monitors", title: "Monitors", icon: Monitor,
                description: "Displays by size and model, with location and assignment.",
            },
            {
                key: "peripherals", title: "Peripherals", icon: Keyboard,
                description: "Keyboards, mice, headsets, webcams, and docks with stock levels.",
            },
            {
                key: "parts", title: "Parts and Accessories", icon: Package,
                description: "Spare parts stock levels against reorder thresholds.",
            },
            {
                key: "other_assets", title: "Other Assets", icon: Archive,
                description: "Furniture, networking, power, and AV equipment.",
            },
        ],
    },
    {
        name: "Returns",
        color: "bg-amber-50 text-amber-700",
        reports: [
            {
                key: "device_returns", title: "Device Returns", icon: CornerUpLeft,
                description: "Returns from resignations, terminations, and replacements.",
            },
        ],
    },
    {
        name: "Requests",
        color: "bg-violet-50 text-violet-600",
        reports: [
            {
                key: "purchase_requests", title: "Purchase Requests", icon: ShoppingCart,
                description: "Requests by department, cost, and approval status.",
            },
            {
                key: "item_requests", title: "Asset Requests", icon: ClipboardList,
                description: "Employee asset requests by priority and fulfillment.",
            },
        ],
    },
    {
        name: "Forms",
        color: "bg-sky-50 text-sky-700",
        reports: [
            {
                key: "liability_forms", title: "Liability Forms", icon: FileCheck,
                description: "Signature status, assigned employee, and issue dates.",
            },
        ],
    },
];

export const reportTypes = reportGroups.flatMap((group) => group.reports);

const dateTime = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" });
const day = (value) => new Date(`${value}T00:00:00`).toLocaleDateString("en-US", { dateStyle: "medium" });

export const formatDateTime = (value) => (value ? dateTime.format(new Date(value)) : "—");

// Readable summary of a saved report's filters, e.g. "All time · Status: Working · North Office".
export function describeScope({ filters = {}, locationName }) {
    const parts = [];
    if (filters.date_from && filters.date_to) parts.push(`${day(filters.date_from)} – ${day(filters.date_to)}`);
    else if (filters.date_from) parts.push(`From ${day(filters.date_from)}`);
    else if (filters.date_to) parts.push(`Until ${day(filters.date_to)}`);
    else parts.push("All time");
    if (filters.status) parts.push(`Status: ${filters.status}`);
    if (locationName) parts.push(locationName);

    return parts.join(" · ");
}