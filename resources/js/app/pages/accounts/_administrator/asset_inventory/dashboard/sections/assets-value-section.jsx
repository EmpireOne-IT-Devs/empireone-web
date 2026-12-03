import React from "react";
import { Info } from "lucide-react";
import Card from "@/app/_components/card";
import Radio from "@/app/_components/radio";

export default function AssetsValueSection({ currency, setCurrency }) {
    return (
        <Card
            padding="p-4"
            className="rounded-2xl border-teal-200 bg-gradient-to-r from-teal-50/90 via-emerald-50/70 to-cyan-50/70 shadow-sm"
        >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3 sm:items-center">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white shadow-sm">
                        <Info className="h-4 w-4" />
                    </div>
                    <p className="text-sm font-medium text-teal-950">
                        Values use recorded PHP prices. USD is a display estimate at{" "}
                        <span className="font-bold text-teal-800">₱58 per $1</span>, not a live exchange rate.
                    </p>
                </div>

                <fieldset className="flex items-center gap-4 self-start rounded-xl border border-teal-200/80 bg-white/90 px-4 py-2 shadow-sm sm:self-center">
                    <legend className="sr-only">Display currency</legend>
                    <span className="text-xs font-bold uppercase tracking-wider text-teal-800">
                        Currency
                    </span>
                    <div className="flex items-center gap-4">
                        {["PHP", "USD"].map((option) => (
                            <Radio
                                key={option}
                                name="dashboard_currency"
                                label={option === "PHP" ? "PHP (₱)" : "USD ($)"}
                                value={option}
                                checked={currency === option}
                                onChange={() => setCurrency(option)}
                            />
                        ))}
                    </div>
                </fieldset>
            </div>
        </Card>
    );
}
