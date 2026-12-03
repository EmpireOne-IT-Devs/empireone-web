import React from "react";
import { Info } from "lucide-react";
import Card from "@/app/_components/card";
import Radio from "@/app/_components/radio";

export default function AssetsValueSection({ currency, setCurrency }) {
    return (
        <Card padding="p-4" className="rounded-2xl border-purple-100 bg-purple-50">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="flex items-start gap-2 text-sm text-purple-900"><Info className="h-5 w-5 shrink-0" />Values use recorded PHP prices. USD is an estimate at ₱58 per $1, not a live exchange rate.</p>
                <fieldset className="flex items-center gap-4">
                    <legend className="text-xs font-semibold text-gray-600">Currency</legend>
                    {["PHP", "USD"].map((option) => <Radio key={option} name="dashboard_currency" label={option} value={option} checked={currency === option} onChange={() => setCurrency(option)} />)}
                </fieldset>
            </div>
        </Card>
    );
}
