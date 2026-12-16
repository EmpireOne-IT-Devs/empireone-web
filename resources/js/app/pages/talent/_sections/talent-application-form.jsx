import axios from "axios";
import moment from "moment";
import React, { useState, useEffect } from "react";
import { useForm } from "react-hook-form";

import JobPostingSection from "./job-posting-section";
import PersonalInformationSection from "./personal-information-section";
import AddressInformationSection from "./address-information-section";
import UploadCvSection from "./upload-cv-section";
import FinalReviewSection from "./final-review-section";
import file_convert_blob from "@/app/lib/file-convert-blob";
import { apply_job_application_service } from "@/app/services/job-application-service";
import { setAlert, setJobPostingId } from "@/app/redux/app-slice";
import { useDispatch, useSelector } from "react-redux";
import { Link, router } from "@inertiajs/react";
import { FiBriefcase as BriefcaseIcon } from "react-icons/fi";
import { MapPin } from "lucide-react";
import SetScheduleSection from "./set-schedule-section";
import { checking_applicant_service } from "@/app/services/applicants-service";
import { getLeadAttributionFields } from "@/lib/leadAttribution";
import DataPrivacyConsentSection from "./data-privacy-consent-section";

const TalentApplicationForm = () => {
    const savedData = JSON.parse(localStorage.getItem("talent_data") || "{}");
    const savedStep = parseInt(localStorage.getItem("talent_step") || "0");
    const { job_posting_id } = useSelector((store) => store.app);
    const { job_postings } = useSelector((store) => store.job_postings);
    const dispatch = useDispatch();

    const [step, setStep] = useState(savedStep);
    const [isConsented, setIsConsented] = useState(false);
    const [loading, setLoading] = useState(false);
    const [checkingStatus, setCheckingStatus] = useState({
        message: null,
        status: null,
    });
    const { interviewer } = useSelector((store) => store.app);
    const [position, setPosition] = useState("");
    const [location, setLocation] = useState("");

    const referral_id = new URLSearchParams(window.location.search).get(
        "referral_id",
    );
    const job_post_id = new URLSearchParams(window.location.search).get(
        "job_posting_id",
    );
    const source =
        new URLSearchParams(window.location.search).get("source") ??
        "Online Application";

    const {
        register,
        handleSubmit,
        watch,
        trigger,
        control,
        setValue,
        reset,
        formState: { errors },
    } = useForm({
        defaultValues: {
            position: "",
            file_name: "",
            interview_type: "Virtual",
            is_previous_employee: false,
            gender: "",
            experiences: [],
            skills: [{ name: "", percentage: 0 }],
            region: "",
            province: "",
            city: "",
            barangay: "",
            zip_code: "",
            previous_employee_status: "",
            marital_status: "",
            cv: [],
            file: null,
            source: source,
            data_privacy_consent: false,
            job_posting_id:
                job_post_id ?? job_posting_id ?? savedData.job_posting_id,
            ...savedData,
        },
    });

    const watchedValues = watch();
    let cvFile = watchedValues.cv?.[0];
    let base64File = file_convert_blob(cvFile);

    useEffect(() => {
        setStep(0);
    }, []);

    useEffect(() => {
        if (job_postings && watchedValues.job_posting_id) {
            const selected_posting = job_postings.find(
                (res) => res.id == watchedValues.job_posting_id,
            );
            setPosition(selected_posting?.job_requisition?.title || "");
            setLocation(
                selected_posting?.job_requisition?.location?.name || "",
            );
        }
    }, [watchedValues.job_posting_id, job_postings]);

    useEffect(() => {
        async function load_data() {
            if (cvFile?.name) {
                setValue("file_name", cvFile?.name);
                setValue("file", await base64File);
            }
            if (job_posting_id || savedData.job_posting_id) {
                setValue(
                    "job_posting_id",
                    job_posting_id ?? savedData.job_posting_id,
                );
            }
        }
        load_data();
    }, [cvFile?.name, job_posting_id]);

    useEffect(() => {
        if (watchedValues.job_posting_id) {
            dispatch(setJobPostingId(watchedValues.job_posting_id));
        }
    }, [watchedValues.job_posting_id]);

    useEffect(() => {
        const timeout = setTimeout(async () => {
            localStorage.setItem("talent_data", JSON.stringify(watchedValues));
        }, 500);
        return () => clearTimeout(timeout);
    }, [watchedValues, cvFile?.name, job_posting_id]);

    useEffect(() => {
        localStorage.setItem("talent_step", step);
    }, [step]);

    // If job_posting_id is in the URL, skip Position (0) and land on Consent (1)
    useEffect(() => {
        if (job_post_id && step <= 0) {
            dispatch(setJobPostingId(job_post_id));
            setValue("job_posting_id", job_post_id);
            setStep(1);
        }
    }, [step, job_post_id]);

    useEffect(() => {
        async function get_data() {
            const result = await checking_applicant_service({
                ...watchedValues,
                email: watchedValues.email,
            });
            setCheckingStatus(result);
        }
        get_data();
    }, []);

    // Step 1 (Consent) -> Proceed to Step 2 (Details) only if checked
    const handleConsentProceed = () => {
        if (!isConsented) return;
        setValue("data_privacy_consent", true);
        setStep(2);
    };

    const nextStep = async () => {
        if (step == 2 && checkingStatus.status != "available") {
            return router.visit(
                `/talent/application/notification?message=${checkingStatus.message}&status=${checkingStatus.status}`,
            );
        }

        const fieldsToValidate = [
            "first_name",
            "last_name",
            "middle_name",
            "email",
            "contact",
            "date_of_birth",
            "gender",
            "school_name",
            "nationality",
            "birth_place",
            "course",
            "department_id",
            "previous_employee_status",
            "marital_status",
            "year_graduated",
            "degree",
            "cv",
            "region",
            "province",
            "city",
            "barangay",
            "zip_code",
            "street",
        ];

        const isValid = await trigger(fieldsToValidate);
        if (isValid) setStep((curr) => curr + 1);
    };

    const prevStep = () => {
        setStep((curr) => Math.max(0, curr - 1));
    };

    const onSubmit = async (data) => {
        const finalData = {
            ...data,
            ...getLeadAttributionFields(),
            data_privacy_consent: isConsented,
            referral_id: referral_id,
            source: data.source || source,
            position: position,
            interviewer_id: interviewer.interviewer_id,
            previous_employee_status:
                data.is_previous_employee == "Yes"
                    ? data.previous_employee_status
                    : null,
        };
        try {
            setLoading(true);
            await apply_job_application_service(finalData);
            await dispatch(
                setAlert({
                    type: "success",
                    title: "Talent Application Submitted Successfully!",
                    message: "Please review your email.",
                    open: true,
                }),
            );
            setLoading(false);
            localStorage.clear();
            setIsConsented(false);
            reset({
                position: "",
                gender: "",
                experiences: [],
                skills: [{ name: "", percentage: 0 }],
                region: "",
                province: "",
                city: "",
                barangay: "",
                zip_code: "",
                cv: [],
                file: null,
                marital_status: "",
                job_posting_id: "",
                data_privacy_consent: false,
            });
            setStep(0);
        } catch (error) {
            setLoading(false);
        }
    };

    const stepLabels = ["Position", "Consent", "Details", "Schedule", "Review"];
    const totalSteps = stepLabels.length - 1;

    return (
        <>
            <div
                className="px-5 pb-5 lg:px-10 border-b"
                style={{ borderColor: "rgba(168,85,247,0.15)" }}
            >
                <div className="flex items-center mb-4 mt-8">
                    <div className="flex items-center gap-2 justify-between w-full">
                        {stepLabels.map((label, i) => {
                            const idx = i;
                            const isActive = step === idx;
                            const isDone = step > idx;
                            return (
                                <div
                                    key={label}
                                    className={`flex items-center gap-3 h-10 ${
                                        idx < totalSteps ? "w-full" : "shrink-0"
                                    }`}
                                >
                                    <div
                                        className="flex w-7 h-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-all duration-300"
                                        style={{
                                            background: isDone
                                                ? "linear-gradient(135deg,#a855f7,#fb923c)"
                                                : isActive
                                                  ? "rgba(168,85,247,0.15)"
                                                  : "rgba(168,85,247,0.07)",
                                            border: isActive
                                                ? "1.5px solid rgba(168,85,247,0.8)"
                                                : isDone
                                                  ? "1.5px solid transparent"
                                                  : "1.5px solid rgba(168,85,247,0.25)",
                                            color: isDone
                                                ? "#fff"
                                                : isActive
                                                  ? "#9333ea"
                                                  : "rgba(120,90,160,0.6)",
                                        }}
                                    >
                                        {isDone ? "✓" : idx + 1}
                                    </div>
                                    <span
                                        className="text-xs font-semibold hidden sm:block whitespace-nowrap"
                                        style={{
                                            color: isActive
                                                ? "#9333ea"
                                                : isDone
                                                  ? "rgba(234,88,12,0.9)"
                                                  : "rgba(120,90,160,0.45)",
                                        }}
                                    >
                                        {label}
                                    </span>
                                    {idx < totalSteps && (
                                        <div
                                            className="w-full h-px mx-1 hidden sm:block"
                                            style={{
                                                background:
                                                    step > idx
                                                        ? "linear-gradient(90deg,#a855f7,#fb923c)"
                                                        : "rgba(168,85,247,0.15)",
                                            }}
                                        />
                                    )}
                                </div>
                            );
                        })}
                    </div>
                    <span
                        className="ml-3 text-xs font-bold tabular-nums"
                        style={{
                            background:
                                "linear-gradient(90deg,#c084fc,#fb923c)",
                            WebkitBackgroundClip: "text",
                            WebkitTextFillColor: "transparent",
                        }}
                    >
                        {Math.round((step / totalSteps) * 100)}%
                    </span>
                </div>

                {/* Progress bar */}
                <div
                    className="w-full rounded-full h-1.5"
                    style={{ background: "rgba(168,85,247,0.1)" }}
                >
                    <div
                        className="h-1.5 rounded-full transition-all duration-500 ease-out"
                        style={{
                            width: `${(step / totalSteps) * 100}%`,
                            background:
                                "linear-gradient(90deg,#a855f7 0%,#3b82f6 50%,#fb923c 100%)",
                            boxShadow: "0 0 10px rgba(168,85,247,0.5)",
                        }}
                    />
                </div>
            </div>

            <form
                className="p-5 lg:px-10 lg:py-8"
                onSubmit={handleSubmit(onSubmit)}
            >
                {/* Step 0: Job Position Selection */}
                {step === 0 && (
                    <>
                        <div className="w-full px-2 mb-2 text-left">
                            <Link
                                href="/talent/application"
                                className="inline-flex items-center gap-2 text-sm font-bold text-blue-500 hover:text-blue-700 transition-colors"
                            >
                                <span>&larr;</span> Back to Locations
                            </Link>
                        </div>
                        <JobPostingSection setStep={setStep} />
                    </>
                )}

                {/* Banner shown once a position is selected (Step 1+) */}
                {step >= 1 && position && (
                    <div
                        className="flex items-center gap-3 pb-5 mb-6 rounded-xl px-4 py-3"
                        style={{
                            background: "rgba(168,85,247,0.08)",
                            border: "1px solid rgba(168,85,247,0.2)",
                        }}
                    >
                        <div
                            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                            style={{
                                background:
                                    "linear-gradient(135deg,rgba(168,85,247,0.3),rgba(59,130,246,0.2))",
                                border: "1px solid rgba(168,85,247,0.3)",
                            }}
                        >
                            <BriefcaseIcon
                                className="w-5 h-5"
                                style={{ color: "#c084fc" }}
                            />
                        </div>
                        <div className="leading-tight">
                            <p
                                className="text-xs font-semibold uppercase tracking-widest"
                                style={{ color: "#9333ea" }}
                            >
                                Applying for
                            </p>
                            <p
                                className="text-lg font-bold uppercase tracking-wide"
                                style={{
                                    background:
                                        "linear-gradient(90deg,#c084fc 0%,#93c5fd 55%,#fb923c 100%)",
                                    WebkitBackgroundClip: "text",
                                    WebkitTextFillColor: "transparent",
                                }}
                            >
                                {position}
                            </p>
                        </div>
                        {location && (
                            <div className="flex-1 flex items-center justify-end gap-1.5 text-sm font-semibold text-gray-600">
                                <MapPin
                                    className="w-4 h-4 shrink-0"
                                    style={{ color: "#9333ea" }}
                                />
                                <span>{location}</span>
                            </div>
                        )}
                    </div>
                )}

                {/* Step 1: Data Privacy Consent */}
                {step === 1 && (
                    <DataPrivacyConsentSection
                        isConsented={isConsented}
                        setIsConsented={setIsConsented}
                        onProceed={handleConsentProceed}
                        onBack={prevStep}
                    />
                )}

                {/* Step 2: Personal Information, Address & CV */}
                {step === 2 && (
                    <>
                        <PersonalInformationSection
                            prevStep={prevStep}
                            nextStep={nextStep}
                            register={register}
                            errors={errors}
                            control={control}
                            setValue={setValue}
                            watchedValues={watchedValues}
                            setCheckingStatus={setCheckingStatus}
                        />
                        <AddressInformationSection
                            watchedValues={watchedValues}
                            register={register}
                            errors={errors}
                        />
                        <UploadCvSection
                            prevStep={prevStep}
                            nextStep={nextStep}
                            register={register}
                            errors={errors}
                            watchedValues={watchedValues}
                        />
                    </>
                )}

                {/* Step 3: Set Schedule */}
                {step === 3 && (
                    <SetScheduleSection
                        prevStep={prevStep}
                        register={register}
                        nextStep={nextStep}
                        setValue={setValue}
                        errors={errors}
                        watchedValues={watchedValues}
                    />
                )}

                {/* Step 4: Final Review */}
                {step === 4 && (
                    <FinalReviewSection
                        prevStep={prevStep}
                        watchedValues={watchedValues}
                        loading={loading}
                    />
                )}
            </form>
        </>
    );
};

export default TalentApplicationForm;