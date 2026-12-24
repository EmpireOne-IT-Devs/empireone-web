import React from "react";
import AssetInventory from "../layout";
import Layout from "../../../layout";
import ReportHeaderSection from "./sections/report-header-section";
import AskAiSection from "./sections/ask-ai-section";
import ReportTypesSection from "./sections/report-types-section";
import SavedReportsSection from "./sections/saved-reports-section";

export default function Page() {
    return (
        <Layout>
            <AssetInventory>
               <div className="space-y-4">
                    <ReportHeaderSection />
                    <AskAiSection />
                    <ReportTypesSection />
                    <SavedReportsSection />
                </div>
            </AssetInventory>
        </Layout>
    );
}
