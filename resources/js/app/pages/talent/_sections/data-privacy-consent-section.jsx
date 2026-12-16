import React, { useState } from "react";

const CompanyName = () => (
    <span className="font-semibold text-blue-600">
        EmpireOne BPO Solutions Inc.
    </span>
);

const PolicyCard = ({ title, children }) => (
    <div className="rounded-lg border-l-4 border-blue-500 bg-blue-50/70 p-6">
        <h2 className="mb-3 text-base font-semibold text-blue-800">{title}</h2>
        <div className="space-y-3 text-sm leading-relaxed text-slate-600">
            {children}
        </div>
    </div>
);

export default function DataPrivacyConsentSection({
    isConsented,
    setIsConsented,
    onProceed,
    onBack,
}) {
    const [showError, setShowError] = useState(false);

    const handleCheckboxChange = (e) => {
        const checked = e.target.checked;
        setIsConsented(checked);
        if (checked) {
            setShowError(false);
        }
    };

    const handleContinue = () => {
        if (!isConsented) {
            setShowError(true);
            return;
        }
        onProceed();
    };

    return (
        <section className="mx-auto max-w-4xl bg-white px-2 py-4 sm:px-6 sm:py-6">
            {/* Header */}
            <div className="border-b border-slate-200 pb-6 text-center">
                <h1 className="text-xl sm:text-2xl font-bold tracking-wide text-slate-900">
                    PRIVACY POLICY AND DATA PROTECTION CONSENT
                </h1>
            </div>

            {/* Policy Sections */}
            <div className="mt-6 space-y-5">
                <PolicyCard title="Data Collection Notice">
                    <p>
                        <CompanyName /> has obtained your personal data, resume
                        and personally identifiable information directly from
                        you or from any other third parties with whom you have
                        shared your resume for employment or engagement or from
                        the sources over internet, job portals, social media
                        etc.
                    </p>
                </PolicyCard>

                <PolicyCard title="Selection Process">
                    <p>
                        During our process of selection, your resume and other
                        personal information will be exposed to our internal
                        employees and other stakeholders who are responsible for
                        the process.
                    </p>
                    <p>
                        Post selection process you may be hired for permanent
                        employment / specific engagement/ contract employee /
                        consultant at <CompanyName /> or may not be found
                        suitable for a specific role or engagement.
                    </p>
                </PolicyCard>

                <PolicyCard title="Data Retention Policy">
                    <p>
                        <CompanyName /> reserves the right of keeping your
                        resume, personal information in our database for the
                        future employment purpose as we may find it suitable.
                    </p>
                </PolicyCard>

                <PolicyCard title="Data Protection Commitment">
                    <p>
                        We will{" "}
                        <span className="font-semibold text-emerald-600">
                            not
                        </span>{" "}
                        be using and sharing the data with any third party. We
                        are committed to preserving confidentiality, integrity
                        and availability of your personal data.
                    </p>
                </PolicyCard>

                <PolicyCard title="Consent Requirement">
                    <p>
                        We would request you to go through the details carefully
                        and provide your consent by signing in this document.{" "}
                        <span className="font-semibold text-blue-600">
                            Without your consent we may not be able to process
                            your resume.
                        </span>
                    </p>
                    <p>
                        <CompanyName /> is abided by data protection rights of
                        individuals and you can choose to exercise your data
                        protection rights by not signing or agreeing in this
                        document.
                    </p>
                </PolicyCard>

                <PolicyCard title="Right to Rectification">
                    <p>
                        You have the right to rectification of inaccurate
                        personal data by providing details of corrections
                        required or latest resume by sending mail to concerned{" "}
                        <CompanyName /> stakeholder.
                    </p>
                </PolicyCard>
            </div>

            {/* Footer Note & Consent Checkbox */}
            <div className="mt-8 border-t border-slate-200 pt-6">
                <p className="text-center text-xs text-slate-500 mb-5">
                    Please read this document carefully before providing your
                    consent and agreeing to the terms outlined herein.
                </p>

                <label
                    htmlFor="privacy-consent-checkbox"
                    className={`flex items-start gap-3 rounded-xl border p-4 cursor-pointer transition-colors ${
                        isConsented
                            ? "border-blue-500 bg-blue-50/50"
                            : "border-slate-300 bg-slate-50 hover:border-blue-400"
                    }`}
                >
                    <input
                        id="privacy-consent-checkbox"
                        type="checkbox"
                        checked={isConsented}
                        onChange={handleCheckboxChange}
                        className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                    />
                    <span className="text-sm font-medium text-slate-700 select-none">
                        I have read, understood, and agree to the{" "}
                        <span className="font-semibold text-blue-600">
                            Privacy Policy and Data Protection Consent
                        </span>{" "}
                        terms outlined above.
                    </span>
                </label>

                {showError && !isConsented && (
                    <p className="mt-2 text-xs font-semibold text-rose-600">
                        You must check the consent box above before proceeding.
                    </p>
                )}

                <div className="mt-6 flex items-center justify-between gap-3">
                    {onBack && (
                        <button
                            type="button"
                            onClick={onBack}
                            className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                        >
                            &larr; Back
                        </button>
                    )}
                    <button
                        type="button"
                        disabled={!isConsented}
                        onClick={handleContinue}
                        className={`ml-auto rounded-xl px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-all ${
                            isConsented
                                ? "bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 cursor-pointer"
                                : "bg-slate-300 text-slate-500 cursor-not-allowed"
                        }`}
                    >
                        I Agree &amp; Proceed &rarr;
                    </button>
                </div>
            </div>
        </section>
    );
}
