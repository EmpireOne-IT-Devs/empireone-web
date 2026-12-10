import React from "react";
import { Head } from "@inertiajs/react";
import Layout from "@/app/pages/accounts/layout";
import Badge from "@/app/_components/badge";
import Button from "@/app/_components/button";
import { AssetAccountabilityDocument } from "./sections/asset-accountability-document";
import AcknowledgmentControls from "./sections/acknowledgment-controls";
import { LiabilityDownload } from "./sections/liability-download";
import useLiabilityForm from "./sections/use-liability-form";

function SigningForm({ id }) {
    const { form, loading, error, reload, run, busy, actionError } = useLiabilityForm(id);
    if (loading) return <p role="status">Loading your accountability form...</p>;
    if (error || !form) return (
        <div className="space-y-3">
            <p role="alert" className="text-sm text-red-700">{error?.message ?? "The form could not be loaded."}</p>
            <Button type="button" variant="secondary" outlined onClick={reload}>Retry</Button>
        </div>
    );

    return (
        <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-3">
                <Badge label={form.status} variant={form.canAcknowledge ? "warning" : form.signature ? "success" : "secondary"} />
                {form.signature && <LiabilityDownload form={form} />}
            </div>
            <AssetAccountabilityDocument form={form} />
            <AcknowledgmentControls form={form} run={run} busy={busy} actionError={actionError} reload={reload} />
            {form.status === "Acknowledged" && (
                <p role="status" className="text-sm text-green-700">
                    {form.source === "paper"
                        ? "This liability form records your acknowledgment of the signed paper original."
                        : form.acknowledgedOnBehalf
                        ? `This form was acknowledged on your behalf by ${form.printedName}.`
                        : "Your acknowledgment has been saved."}
                </p>
            )}
            {form.status === "Voided" && <p role="status" className="text-sm text-gray-600">This form was voided. Contact your asset custodian if you need help.</p>}
        </div>
    );
}

export default function Page({ id }) {
    return (
        <Layout>
            <Head title="Asset Accountability Form" />
            <section className="mx-auto max-w-4xl space-y-4 text-gray-900">
                <h1 className="text-xl font-bold sm:text-2xl">Asset Accountability Form</h1>
                <SigningForm key={id} id={id} />
            </section>
        </Layout>
    );
}
