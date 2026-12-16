import React from "react";
import AssetTable from "../../_components/asset-table";
import { formatDate, formatMoney } from "./peripheral-helpers";

export default function TableSection(props) {
    return (
        <AssetTable
            {...props}
            category="peripherals"
            formatDate={formatDate}
            formatMoney={formatMoney}
            noun="peripherals"
            emptyTitle="No peripherals yet"
            emptyDescription="Add the first peripheral to start tracking stock."
        />
    );
}
