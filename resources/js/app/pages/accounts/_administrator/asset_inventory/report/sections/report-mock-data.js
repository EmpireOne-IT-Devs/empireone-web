import {
    Archive, ClipboardList, CornerUpLeft, Cpu, FileCheck, Keyboard,
    Laptop, Monitor, Package, ShoppingCart,
} from "lucide-react";

export const suggestions = [
    "Devices not assigned this month",
    "Device returns pending inspection",
    "Liability forms not yet signed",
    "Parts below reorder level",
    "Purchase requests awaiting approval",
];

export const reportGroups = [
    {
        name: "Inventory",
        color: "bg-teal-50 text-teal-700",
        reports: [
            {
                title: "Devices", icon: Laptop, count: 240, lastGenerated: "Dec 18, 2026",
                description: "Laptops, desktops, tablets, and phones with warranty and cost.",
            },
            {
                title: "System Units", icon: Cpu, count: 220, lastGenerated: "Dec 15, 2026",
                description: "Desktop CPUs by spec, operating system, and assignment.",
            },
            {
                title: "Monitors", icon: Monitor, count: 230, lastGenerated: "Dec 12, 2026",
                description: "Displays by size and model, with station placement.",
            },
            {
                title: "Peripherals", icon: Keyboard, count: 210, lastGenerated: "Dec 10, 2026",
                description: "Keyboards, mice, headsets, webcams, and docks by station.",
            },
            {
                title: "Parts and Accessories", icon: Package, count: 200, lastGenerated: "Dec 17, 2026",
                description: "Spare parts stock levels against reorder thresholds.",
            },
            {
                title: "Other Assets", icon: Archive, count: 200, lastGenerated: "Nov 28, 2026",
                description: "Furniture, networking, power, and AV equipment.",
            },
        ],
    },
    {
        name: "Returns",
        color: "bg-amber-50 text-amber-700",
        reports: [
            {
                title: "Device Returns", icon: CornerUpLeft, count: 210, lastGenerated: "Dec 19, 2026",
                description: "Returns from resignations, terminations, and replacements.",
            },
        ],
    },
    {
        name: "Requests",
        color: "bg-violet-50 text-violet-600",
        reports: [
            {
                title: "Purchase Requests", icon: ShoppingCart, count: 200, lastGenerated: "Dec 16, 2026",
                description: "Requests by department, cost, and approval status.",
            },
            {
                title: "Asset Requests", icon: ClipboardList, count: 220, lastGenerated: "Dec 14, 2026",
                description: "Employee asset requests by priority and fulfillment.",
            },
        ],
    },
    {
        name: "Forms",
        color: "bg-sky-50 text-sky-700",
        reports: [
            {
                title: "Liability Forms", icon: FileCheck, count: 210, lastGenerated: "Dec 19, 2026",
                description: "Signature status, liability amounts, and asset returns.",
            },
        ],
    },
];

export const savedReports = [
    {
        name: "Unsigned Liability Forms", type: "Liability Forms", scope: "All time · Status: Pending",
        author: "Wacky Hojilla", created: "Dec 20, 2026, 9:24 AM", format: "PDF", status: "Ready",
    },
    {
        name: "Monthly Device Inventory — December", type: "Devices", scope: "All time",
        author: "Wacky Hojilla", created: "Dec 18, 2026, 4:42 PM", format: "PDF", status: "Ready",
    },
    {
        name: "Devices + Device Returns Reconciliation", type: "Devices + Device Returns", scope: "All time",
        author: "Andrea Santos", created: "Dec 17, 2026, 11:05 AM", format: "Excel", status: "Ready",
    },
    {
        name: "Station 3 Monitor Audit", type: "Monitors", scope: "All time · Station 3",
        author: "Mark Bautista", created: "Dec 16, 2026, 2:18 PM", format: "PDF", status: "Failed",
    },
    {
        name: "Pending Purchase Requests", type: "Purchase Requests", scope: "All time · Status: Pending",
        author: "Mark Bautista", created: "Dec 15, 2026, 10:30 AM", format: "CSV", status: "Ready",
    },
    {
        name: "Parts Reorder Watchlist", type: "Parts and Accessories", scope: "All time · At or below reorder level",
        author: "Wacky Hojilla", created: "Dec 12, 2026, 8:55 AM", format: "Excel", status: "Ready",
    },
    {
        name: "Device Returns — Q4", type: "Device Returns", scope: "This quarter",
        author: "Andrea Santos", created: "Dec 8, 2026, 5:20 PM", format: "Excel", status: "Ready",
    },
    {
        name: "Asset Requests — Q4 Fulfillment", type: "Asset Requests", scope: "This quarter",
        author: "Wacky Hojilla", created: "Dec 2, 2026, 1:10 PM", format: "PDF", status: "Ready",
    },
];
