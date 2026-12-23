import React, { useEffect } from "react";
import AgentOfferLetterPreview from "./jo_documents/agent-document";
import store from "@/app/store/store";
import { get_job_offer_by_id_thunk } from "@/app/redux/applicant-thunk";
import { useSelector } from "react-redux";
import AcceptJobOfferSection from "./_sections/accept-job-offer-section";
import VerifySection from "./_sections/verify-section";
import { get_user_by_id_thunk } from "@/app/redux/app-thunk";
import ApprovedJOSection from "./jo_documents/approved-jo-section";
import FixedTermJobOffer from "./jo_documents/fixed-term-job-offer";

export default function Page({ auth }) {
    console.log("auth", auth?.user);
    const { job_offer } = useSelector((store) => store.applicants);
    const { user } = useSelector((store) => store.app);
    useEffect(() => {
        store.dispatch(
            get_job_offer_by_id_thunk(window.location.pathname.split("/")[4]),
        );
    }, []);
    useEffect(() => {
        if (job_offer?.user_id) {
            store.dispatch(get_user_by_id_thunk(job_offer?.user_id));
        }
    }, [job_offer?.user_id]);
    console.log("job_offer1", job_offer);
    console.log("job_offer2", user);
    function verified_section() {
        if (
            job_offer?.user_id == auth?.user?.id &&
            job_offer?.status == "Pending" &&
            user?.account_employee?.signature === undefined
        ) {
            return <VerifySection />;
        } else if (
            job_offer?.user_id == auth?.user?.id &&
            job_offer?.status == "Pending" &&
            user?.account_employee?.signature === null
        ) {
            return (
                user?.account_employee?.signature === null && <VerifySection />
            );
        } else if (user?.account_employee?.signature != null) {
            return (
                <>
                    {job_offer?.job_application?.job_posting?.job_requisition
                        ?.employment_type == "Fixed Term/Project-Based" && (
                        <FixedTermJobOffer
                            name="Agent Offer"
                            type="offer"
                            applicant_signature={
                                user?.account_employee?.signature
                            }
                        />
                    )}
                    {job_offer?.job_application?.job_posting?.job_requisition
                        ?.employment_type != "Fixed Term/Project-Based" && (
                        <AgentOfferLetterPreview
                            name="Agent Offer"
                            type="offer"
                            applicant_signature={
                                user?.account_employee?.signature
                            }
                        />
                    )}

                    {job_offer?.user_id == auth?.user?.id &&
                        job_offer?.status == "Pending" && (
                            <AcceptJobOfferSection />
                        )}
                    {job_offer?.status == "In Review" && (
                        <ApprovedJOSection props_data={job_offer} />
                    )}
                </>
            );
        } else {
            return (
                <>
                    {job_offer?.job_application?.job_posting?.job_requisition
                        ?.employment_type == "Fixed Term/Project-Based" && (
                        <FixedTermJobOffer
                            name="Agent Offer"
                            type="offer"
                            applicant_signature={
                                user?.account_employee?.signature
                            }
                        />
                    )}
                    {job_offer?.job_application?.job_posting?.job_requisition
                        ?.employment_type != "Fixed Term/Project-Based" && (
                        <AgentOfferLetterPreview
                            name="Agent Offer"
                            type="offer"
                            applicant_signature={
                                user?.account_employee?.signature
                            }
                        />
                    )}
                    {job_offer?.status == "In Review" && (
                        <ApprovedJOSection props_data={job_offer} />
                    )}
                </>
            );
        }
    }
    return verified_section();
}
