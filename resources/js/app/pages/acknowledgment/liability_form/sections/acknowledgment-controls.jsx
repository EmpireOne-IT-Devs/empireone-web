import React, { useState } from "react";
import Button from "@/app/_components/button";
import Checkbox from "@/app/_components/checkbox";
import { getAccountabilityDocument } from "./accountability-template";

export default function AcknowledgmentControls({ form, run, busy, actionError, reload, onAttempt, onAcknowledged }) {
    const [accepted, setAccepted] = useState(false);
    const [attempted, setAttempted] = useState(false);
    const fieldError = attempted ? actionError?.errors?.accepted?.[0] : null;
    const signatureError = attempted ? actionError?.errors?.signature?.[0] : null;

    const acknowledge = async (event) => {
        event.preventDefault();
        if (!accepted || !form.canAcknowledge || !getAccountabilityDocument(form)) return;
        setAttempted(true);
        onAttempt?.();
        const succeeded = await run("acknowledge", { accepted, templateVersion: form.templateVersion });
        if (succeeded) onAcknowledged?.();
    };

    if (!form.canAcknowledge || !getAccountabilityDocument(form)) return null;

    return (
        <form onSubmit={acknowledge} className="space-y-4 rounded-xl border border-gray-200 bg-white p-4 sm:p-6">
            <p className="text-sm text-gray-600">Confirm only after you receive the listed property. Your signature on file will be applied to this form.</p>
            <Checkbox
                name="accept-accountability"
                label="I acknowledge receipt and agree to the terms shown above."
                checked={accepted}
                onChange={(event) => setAccepted(event.target.checked)}
                disabled={Boolean(busy)}
                required
                error={fieldError}
            />
            {attempted && actionError && !fieldError && (
                <div role="alert" className="space-y-2 text-sm text-red-700">
                    <p>{signatureError ?? actionError.message}</p>
                    {actionError.status === 409 && <Button type="button" variant="secondary" outlined onClick={() => {
                        setAccepted(false);
                        setAttempted(false);
                        reload();
                    }}>Reload form</Button>}
                </div>
            )}
            <Button type="submit" variant="primary" loading={busy === "acknowledge"} disabled={!accepted || Boolean(busy)}>
                Acknowledge and apply signature
            </Button>
        </form>
    );
}
