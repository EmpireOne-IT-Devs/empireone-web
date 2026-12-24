import Tabs from "@/app/_components/tabs";
import React from "react";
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
    const path = window.location.pathname.split("/")[4];

    const tabs = [
        {
            label: <TabLabel icon={LayoutDashboard} text="Dashboard" />,
            path: "/accounts/administrator/asset_inventory/dashboard",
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
                    path: "/accounts/administrator/asset_inventory/purchase_request",
                },
                {
                    label: <TabLabel icon={PackagePlus} text="Item Request" />,
                    path: "/accounts/administrator/asset_inventory/item_request",
                },
                {
                    label: <TabLabel icon={FileText} text="Liability Form" />,
                    path: "/accounts/administrator/asset_inventory/liability_form",
                },
            ],
        },
        {
            label: <TabLabel icon={BarChart2} text="Report" />,
            path: "/accounts/administrator/asset_inventory/report",
            active: path === "report",
        },
    ];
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
