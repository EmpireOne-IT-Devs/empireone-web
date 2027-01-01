import React, { useCallback, useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { get_asset_report_summary_thunk } from "@/app/redux/asset-report-thunk";
import AssetInventory from "../layout";
import Layout from "../../../layout";
import ReportHeaderSection from "./sections/report-header-section";
import AskAiSection from "./sections/ask-ai-section";
import ReportTypesSection from "./sections/report-types-section";
import SavedReportsSection from "./sections/saved-reports-section";
import GenerateReportSection from "./sections/generate-report-section";

export default function Page() {
    const dispatch = useDispatch();
    const { items, loaded, loading, error } = useSelector((state) => state.asset_reports.summary);
    const [generator, setGenerator] = useState({ open: false, type: "", session: 0 });
    const request = useRef(null);

    const loadSummary = useCallback(() => {
        request.current?.abort();
        request.current = dispatch(get_asset_report_summary_thunk());
    }, [dispatch]);

    useEffect(() => {
        loadSummary();
        return () => request.current?.abort();
    }, [loadSummary]);

    const openGenerator = (type = "") =>
        setGenerator((current) => ({ open: true, type, session: current.session + 1 }));

    return (
        <Layout>
            <AssetInventory>
               <div className="space-y-4">
                    <ReportHeaderSection canGenerate={loaded} onGenerate={() => openGenerator()} />
                    <AskAiSection />
                    <ReportTypesSection
                        summary={items}
                        loading={loading || (!loaded && !error)}
                        error={error}
                        onRetry={loadSummary}
                        onGenerate={openGenerator}
                    />
                    <SavedReportsSection onGenerate={() => openGenerator()} />
                </div>
                <GenerateReportSection
                    key={generator.session}
                    isOpen={generator.open}
                    initialType={generator.type}
                    summary={items}
                    onClose={() => setGenerator((current) => ({ ...current, open: false }))}
                />
            </AssetInventory>
        </Layout>
    );
}
