import React from "react";
import { Download, Plus } from "lucide-react";
import Button from "@/app/_components/button";

export default function ReportHeaderSection({ onGenerate, canGenerate }) {
    return (
        <header className="flex flex-wrap items-start justify-between gap-4">
            <div>
                <h1 className="text-2xl font-bold">Reports</h1>
                <p className="mt-1 text-sm text-slate-600">
                    Generate, search, and export asset, inventory, and request reports.
                </p>
            </div>
            <div className="flex flex-wrap gap-2">
                <Button disabled outlined variant="light" size="sm" className="gap-2 !rounded-lg bg-white !px-4 !py-2.5">
                    <Download size={16} aria-hidden="true" /> Export
                </Button>
                <Button disabled={!canGenerate} variant="secondary" size="sm" className="gap-2 !rounded-lg !bg-violet-600 !px-4 !py-2.5 !font-bold hover:!bg-violet-700" onClick={() => onGenerate()}>
                    <Plus size={16} aria-hidden="true" /> Generate Report
                </Button>
            </div>
        </header>
    );
}
