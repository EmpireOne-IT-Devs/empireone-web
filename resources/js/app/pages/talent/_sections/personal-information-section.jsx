import Button from "@/app/_components/button";
import Input from "@/app/_components/input";
import Radio from "@/app/_components/radio";
import Select from "@/app/_components/select";
import Dropdown from "@/Components/Dropdown";
import React, { useRef } from "react";
import { useSelector } from "react-redux";
import { Controller } from "react-hook-form";
import PhoneInput, { isValidPhoneNumber } from "react-phone-number-input";
import "react-phone-number-input/style.css";
import { checking_applicant_service } from "@/app/services/applicants-service";
import { FiCheckCircle, FiInbox, FiMail } from "react-icons/fi";

export default function PersonalInformationSection({
    register,
    errors,
    watchedValues,
    control,
    setValue,
    setCheckingStatus,
}) {
    const { departments } = useSelector((store) => store.departments);
    console.log("departments", departments);

    const typingTimer = useRef(null);

    function checking_applicant(e) {
        const email = e.target.value;

        // 1. Clear the timer stored in the ref
        clearTimeout(typingTimer.current);

        // 2. Assign the new timer to the ref
        typingTimer.current = setTimeout(async () => {
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

            if (email !== "" && emailRegex.test(email)) {
                setValue("email", email);
                try {
                    // Call your API service
                    const result = await checking_applicant_service({
                        ...watchedValues,
                        email: email,
                    });
                    setCheckingStatus(result);
                    console.log("result", result);
                } catch (error) {
                    console.error("Error checking applicant:", error);
                }
            }
        }, 1500);
    }

    return (
        <div className="space-y-6">
            <h2
                className="text-2xl font-bold pb-2"
                style={{
                    background: "linear-gradient(90deg,#c084fc,#93c5fd)",
                    WebkitBackgroundClip: "text",
                    WebkitTextFillColor: "transparent",
                }}
            >
                Personal Details
            </h2>

            <div className="flex flex-wrap gap-4">
                <div className="flex flex-col w-full md:flex-1">
                    <Input
                        label="First Name"
                        name="first_name"
                        {...register("first_name", {
                            required: true,
                        })}
                        error={errors.first_name}
                    />
                </div>
                <div className="flex flex-col w-full md:flex-1">
                    <Input
                        label="Middle Name"
                        name="middle_name"
                        {...register("middle_name")}
                    />
                </div>
                <div className="flex flex-col w-full md:flex-1">
                    <Input
                        label="Last Name"
                        name="last_name"
                        {...register("last_name", {
                            required: true,
                        })}
                        error={errors.last_name}
                    />
                </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Input
                    label="Birthplace"
                    name="birth_place"
                    {...register("birth_place", {
                        required: true,
                    })}
                    error={errors.birth_place}
                />
                <Input
                    label="Nationality"
                    name="nationality"
                    {...register("nationality", {
                        required: true,
                    })}
                    error={errors.nationality}
                />
                <Select
                    label="Marital Status"
                    name="marital_status"
                    {...register("marital_status", {
                        required: true,
                    })}
                    value={watchedValues.marital_status}
                    error={errors.marital_status}
                    options={[
                        { label: "Single", value: "Single" },
                        { label: "Married", value: "Married" },
                        { label: "Divorced", value: "Divorced" },
                        { label: "Widowed", value: "Widowed" },
                    ]}
                />
                <div className="flex flex-col flex-1 w-full">
                    <div className="flex flex-col flex-1 w-full">
                        <>
                            <label className="text-sm font-medium mb-2 text-center">
                                Have you previously worked for EmpireOne?
                            </label>
                            <div className="flex gap-4 items-center justify-center">
                                <Radio
                                    label="Yes"
                                    value="Yes"
                                    {...register("is_previous_employee", {
                                        required: true,
                                    })}
                                />
                                <Radio
                                    label="No"
                                    value="No"
                                    {...register("is_previous_employee", {
                                        required: true,
                                    })}
                                />
                            </div>
                            {errors.is_previous_employee && (
                                <span className="text-red-500 text-sm">
                                    This field is required.
                                </span>
                            )}
                        </>
                    </div>
                </div>

                {watchedValues.is_previous_employee === "Yes" && (
                    <div className="mt-4">
                        <Select
                            label="What department did you work for?"
                            {...register("previous_employee_status", {
                                required: "Please specify the department.",
                            })}
                            options={departments.map((res) => ({
                                ...res,
                                label: res.name,
                                value: res.name,
                            }))}
                            error={errors.previous_employee_status}
                            value={watchedValues.previous_employee_status}
                        />
                    </div>
                )}
            </div>

            <div className="group relative overflow-hidden rounded-xl border border-amber-200/90 bg-gradient-to-br from-amber-50 via-orange-50/40 to-white p-3.5 sm:p-5 shadow-sm transition-all duration-300 hover:border-amber-300 hover:shadow-md">
                {/* Left Accent Bar */}
                <div className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-amber-400 via-orange-400 to-purple-500" />

                <div className="flex flex-col gap-3 pl-1.5 sm:flex-row sm:items-start sm:gap-3.5">
                    {/* Desktop Icon */}
                    <div className="hidden sm:flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100/90 text-amber-600 ring-1 ring-amber-200 transition-transform duration-300 group-hover:scale-105">
                        <FiMail className="h-5 w-5" />
                    </div>

                    {/* Text & Highlights */}
                    <div className="min-w-0 flex-1 space-y-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                            {/* Mobile Inline Icon */}
                            <div className="flex sm:hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-100/90 text-amber-600 ring-1 ring-amber-200">
                                <FiMail className="h-4 w-4" />
                            </div>

                            <h4 className="text-sm font-bold tracking-tight text-amber-950">
                                Important Reminder
                            </h4>

                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-700">
                                Action Required
                            </span>
                        </div>

                        <p className="text-xs sm:text-sm leading-relaxed text-slate-600">
                            Please ensure your email address is{" "}
                            <span className="font-semibold text-slate-900">
                                correct and active
                            </span>
                            . After submitting your application, regularly check
                            your email (including your{" "}
                            <span className="rounded bg-amber-100/80 px-1.5 py-0.5 font-semibold text-amber-800">
                                spam/junk folder
                            </span>
                            ) for updates regarding your application status and
                            any further instructions.
                        </p>

                        {/* Quick Scannable Pills */}
                        <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:flex-wrap">
                            <span className="flex w-full sm:w-auto items-center gap-2 rounded-lg border border-slate-200/80 bg-white/90 px-2.5 py-1.5 sm:py-1 text-xs font-medium text-slate-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50/40">
                                <FiCheckCircle className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                                <span>Double-check email spelling</span>
                            </span>
                            <span className="flex w-full sm:w-auto items-center gap-2 rounded-lg border border-slate-200/80 bg-white/90 px-2.5 py-1.5 sm:py-1 text-xs font-medium text-slate-700 transition-colors hover:border-amber-300 hover:bg-amber-50/40">
                                <FiInbox className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                                <span>Monitor Inbox &amp; Spam/Junk</span>
                            </span>
                        </div>
                    </div>
                </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex flex-col">
                    <Input
                        label="Email Address"
                        name="email"
                        type="email"
                        {...register("email", {
                            required: true,
                            pattern: {
                                value: /^\S+@\S+$/i,
                                message: "Invalid email",
                            },
                        })}
                        onChange={checking_applicant}
                        error={errors.email}
                    />
                </div>
                <div className="flex flex-col">
                    <Controller
                        name="contact"
                        control={control}
                        rules={{
                            required: "Contact number is required",
                            validate: (value) =>
                                (value && isValidPhoneNumber(value)) ||
                                "Invalid phone number",
                        }}
                        render={({ field: { onChange, value } }) => (
                            <div className="w-full">
                                <div
                                    className={`relative flex items-center rounded-md border bg-white px-3 text-sm text-black transition-colors focus-within:ring-2 focus-within:ring-purple-500 ${
                                        errors.contact
                                            ? "border-red-500 focus-within:ring-red-500"
                                            : "border-gray-300"
                                    }`}
                                >
                                    <PhoneInput
                                        international
                                        defaultCountry="PH"
                                        value={value}
                                        onChange={onChange}
                                        className="w-full py-2.5"
                                    />
                                </div>
                                {errors.contact && (
                                    <p className="mt-1 text-sm text-red-500">
                                        {errors.contact.message}
                                    </p>
                                )}
                            </div>
                        )}
                    />
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex flex-col">
                    <Input
                        label="Date of Birth"
                        name="date_of_birth"
                        type="date"
                        {...register("date_of_birth", {
                            required: true,
                        })}
                        error={errors.date_of_birth}
                    />
                </div>
                <div className="flex flex-col">
                    <Select
                        label="Gender"
                        name="gender"
                        {...register("gender", {
                            required: true,
                        })}
                        options={[
                            { value: "Male", label: "Male" },
                            { value: "Female", label: "Female" },
                            { value: "Non-binary", label: "Non-binary" },
                            { value: "Genderqueer", label: "Genderqueer" },
                            { value: "Agender", label: "Agender" },
                            { value: "Bigender", label: "Bigender" },
                            { value: "Genderfluid", label: "Genderfluid" },
                            { value: "Two-Spirit", label: "Two-Spirit" },
                            { value: "Other", label: "Other" },
                            {
                                value: "Prefer not to say",
                                label: "Prefer not to say",
                            },
                        ]}
                        error={errors.gender}
                        value={watchedValues.gender}
                    />
                </div>
            </div>

            <div className="flex flex-wrap gap-4">
                {/* First Row: Stacked on mobile, 3 columns on medium screens+ */}
                <div className="flex flex-col w-full md:flex-1">
                    <Input
                        label="School Name"
                        name="school_name"
                        {...register("school_name", { required: true })}
                        error={errors.school_name}
                    />
                </div>
                <div className="flex flex-col w-full md:flex-1">
                    <Input
                        label="Course"
                        name="course"
                        {...register("course", { required: true })}
                        error={errors.course}
                    />
                </div>
                <div className="flex flex-col w-full md:flex-1">
                    <Input
                        label="Year Graduated"
                        name="year_graduated"
                        {...register("year_graduated", {
                            required: true,
                        })}
                        error={errors.year_graduated}
                    />
                </div>

                {/* Second Row: Stacked on mobile, 3 columns on medium screens+ */}
                <div className="flex flex-wrap md:flex-nowrap w-full gap-4 mb-4">
                    <div className="flex flex-col w-full md:flex-1">
                        <Select
                            label="Educational Attainment"
                            name="degree"
                            {...register("degree", { required: true })}
                            options={[
                                { value: "N/A", label: "N/A" },
                                {
                                    value: "Elementary Undergraduate",
                                    label: "Elementary Undergraduate",
                                },
                                {
                                    value: "Elementary Graduate",
                                    label: "Elementary Graduate",
                                },
                                {
                                    value: "Highschool/K-12 Undergraduate",
                                    label: "Highschool/K-12 Undergraduate",
                                },
                                {
                                    value: "Highschool/K-12 Graduate",
                                    label: "Highschool/K-12 Graduate",
                                },
                                {
                                    value: "College Level",
                                    label: "College Level",
                                },
                                {
                                    value: "College Graduate",
                                    label: "College Graduate",
                                },
                                {
                                    value: "Vocational Graduate",
                                    label: "Vocational Graduate",
                                },
                                {
                                    value: "Masteral Degree",
                                    label: "Masteral Degree",
                                },
                                {
                                    value: "Doctoral Degree",
                                    label: "Doctoral Degree",
                                },
                            ]}
                            error={errors.degree}
                            value={watchedValues.degree}
                        />
                    </div>

                    <div className="flex flex-col w-full md:flex-1">
                        <Select
                            label="Source"
                            name="source"
                            value={watchedValues.source}
                            {...register("source")}
                            options={[
                                { value: "Facebook", label: "Facebook" },
                                { value: "LinkedIn", label: "LinkedIn" },
                                {
                                    value: "Online Application",
                                    label: "Online Application",
                                },
                                { value: "Referral", label: "Referral" },
                                { value: "Job Fair", label: "Job Fair" },
                                { value: "Walk-in", label: "Walk-in" },
                                { value: "Other", label: "Other" },
                            ]}
                        />
                    </div>
                </div>
            </div>
        </div>
    );
}
