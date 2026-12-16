import React from "react";
import AssetTable from "../../_components/asset-table";
import { formatDate, formatMoney } from "./device-helpers";

export default function TableSection(props) {
    return (
        <AssetTable
            {...props}
            category="devices"
            formatDate={formatDate}
            formatMoney={formatMoney}
            noun="assets"
            emptyTitle="No assets recorded yet"
            emptyDescription="Use Add Device or Import Excel to start tracking inventory."
        />
    );
}
