import Tabs from "@/app/_components/tabs";
import React from "react";
import { usePage } from "@inertiajs/react";
import HeaderSection from "./_sections/header-section";
import {
    FiGrid as LayoutDashboard,
    FiBarChart2 as BarChart2,
    FiShoppingCart as ShoppingCart,
    FiPackage as PackagePlus,
    FiFileText as FileText,
} from "react-icons/fi";
import { FaClipboardList as ClipboardList } from "react-icons/fa";

const TabLabel = ({ icon: Icon, text }) => (
    <span className="flex items-center gap-1.5">
        <Icon size={15} />
        {text}
    </span>
);

export default function AssetInventory({ children }) {
    const segments = window.location.pathname.split("/");
    const path = segments[4];
    const base = `/accounts/${segments[2]}/asset_inventory`;
    const assetAccess = usePage().props.assetAccess;
    const canManageLiability = Boolean(assetAccess?.liability);
    const hasFullAccess = Boolean(assetAccess?.full);

    const tabs = [
        hasFullAccess && {
            label: <TabLabel icon={LayoutDashboard} text="Dashboard" />,
            path: `${base}/dashboard`,
            active: path === "dashboard",
        },

        {
            label: <TabLabel icon={ClipboardList} text="Request Asset" />,
            active: [
                "purchase_request",
                "item_request",
                "liability_form",
            ].includes(path),
            children: [
                {
                    label: <TabLabel icon={ShoppingCart} text="Purchase Request" />,
                    path: `${base}/purchase_request`,
                },
                {
                    label: <TabLabel icon={PackagePlus} text="Item Request" />,
                    path: `${base}/item_request`,
                },
                ...(canManageLiability ? [{
                    label: <TabLabel icon={FileText} text="Liability Form" />,
                    path: `${base}/liability_form`,
                }] : []),
            ],
        },
        hasFullAccess && {
            label: <TabLabel icon={BarChart2} text="Report" />,
            path: `${base}/report`,
            active: path === "report",
        },
    ].filter(Boolean);
    return (
        <div>
            <HeaderSection />

            <div className=" ">
                <Tabs tabs={tabs} />
            </div>

            <div className="p-3">{children}</div>
        </div>
    );
}
