import React, { useState } from "react";
import { Head, Link, router, usePage } from "@inertiajs/react";
import { motion } from "framer-motion";
import { MailWarning, UserX } from "lucide-react";
import Layout from "@/app/pages/accounts/layout";
import Button from "@/app/_components/button";
import { fadeUp } from "@/lib/animations";

const linkBase =
    "inline-flex items-center justify-center rounded-md px-4 py-2 text-base font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500 focus-visible:ring-offset-2";
const primaryLink = `${linkBase} bg-purple-600 text-white hover:bg-purple-700`;
const secondaryLink = `${linkBase} border border-gray-300 text-gray-700 hover:bg-gray-50`;

export default function Page({ reason, assignedEmailHint, adminDetailUrl }) {
    const signedInEmail = usePage().props.auth?.user?.email;
    const [signingOut, setSigningOut] = useState(false);
    const unverified = reason === "unverified";
    const Icon = unverified ? MailWarning : UserX;

    const switchAccount = () => {
        const formUrl = window.location.href;
        setSigningOut(true);
        // Logout answers with a full-page redirect to the login page. Reopening this link straight after
        // makes the login page remember the form, so the next sign-in returns here.
        router.post(route("logout"), {}, { onFinish: () => window.location.assign(formUrl) });
    };

    return (
        <Layout>
            <Head title="Asset Accountability Form" />
            <motion.section
                variants={fadeUp}
                initial="hidden"
                animate="visible"
                className="mx-auto max-w-xl rounded-2xl border border-gray-200 bg-white px-6 py-10 text-center shadow-sm sm:px-8 md:py-12 lg:px-10"
            >
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-purple-50 text-purple-600">
                    <Icon className="h-7 w-7" aria-hidden="true" />
                </span>
                <h1 className="mt-4 text-xl font-bold text-gray-900 sm:text-2xl">
                    {unverified ? "Verify your email to continue" : "This form is assigned to another account"}
                </h1>
                <p className="mt-2 text-sm text-gray-500">
                    {unverified
                        ? "This form is assigned to your account, but your email address is not verified yet. Verify it, then open the link from your email again."
                        : "Only the assigned employee can acknowledge this form. Sign out, then log in with the assigned employee's account to continue."}
                </p>

                <dl className="mt-6 space-y-3 rounded-xl bg-gray-50 p-4 text-left text-sm">
                    <div>
                        <dt className="text-gray-500">You are signed in as</dt>
                        <dd className="break-words font-medium text-gray-900">{signedInEmail ?? "—"}</dd>
                    </div>
                    {!unverified && (
                        <div>
                            <dt className="text-gray-500">Form is assigned to</dt>
                            <dd className="break-words font-medium text-gray-900">
                                {assignedEmailHint ?? "The assigned employee's account"}
                            </dd>
                        </div>
                    )}
                </dl>

                <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-center">
                    {unverified ? (
                        <Link href={route("verification.notice")} className={primaryLink}>
                            Verify my email
                        </Link>
                    ) : (
                        <Button type="button" variant="secondary" loading={signingOut} onClick={switchAccount}>
                            Sign out and switch account
                        </Button>
                    )}
                    {adminDetailUrl && (
                        <Link href={adminDetailUrl} className={secondaryLink}>
                            Open in Liability Forms
                        </Link>
                    )}
                    <Link href={route("dashboard")} className={secondaryLink}>
                        Back to dashboard
                    </Link>
                </div>
            </motion.section>
        </Layout>
    );
}
