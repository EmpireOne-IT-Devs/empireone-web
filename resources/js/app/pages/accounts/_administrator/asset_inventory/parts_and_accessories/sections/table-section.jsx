import React from "react";
import AssetTable from "../../_components/asset-table";
import { formatDate, formatMoney } from "./part-helpers";

export default function TableSection(props) {
    return (
        <AssetTable
            {...props}
            category="parts"
            formatDate={formatDate}
            formatMoney={formatMoney}
            noun="parts"
            emptyTitle="No parts yet"
            emptyDescription="Add the first part to start tracking your inventory."
        />
    );
}
