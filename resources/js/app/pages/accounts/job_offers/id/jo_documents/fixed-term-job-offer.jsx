import React, { useEffect } from "react";
import {
    Document,
    Page,
    Text,
    View,
    StyleSheet,
    Image,
} from "@react-pdf/renderer";
import { useDispatch, useSelector } from "react-redux";
import { usePage } from "@inertiajs/react";
import moment from "moment";
import numberToWords from "number-to-words";
import PDFLoader from "@/app/_components/pdf-loader";
import { setDocument } from "@/app/redux/app-slice";
import { peso_format } from "@/app/lib/peso-format";

const capitalizeName = (value = "") =>
    String(value)
        .trim()
        .replace(/\s+/g, " ")
        .toLowerCase()
        .replace(
            /(^|[\s\-'.])(\p{L})/gu,
            (_, sep, char) => sep + char.toUpperCase(),
        );

const styles = StyleSheet.create({
    page: {
        padding: 40,
        paddingTop: 30,
        paddingBottom: 50,
        fontFamily: "Helvetica",
        fontSize: 9.5,
        lineHeight: 1.4,
        position: "relative",
    },
    logoContainer: {
        alignItems: "flex-start",
        marginBottom: 10,
    },
    logo: {
        width: 120,
        height: 45,
        objectFit: "contain",
    },
    bold: {
        fontFamily: "Helvetica-Bold",
    },
    header: {
        marginBottom: 14,
    },
    headerText: {
        fontFamily: "Helvetica-Bold",
        fontSize: 9.5,
        marginBottom: 2,
    },
    paragraph: {
        marginBottom: 9,
        textAlign: "justify",
    },
    numberedRow: {
        flexDirection: "row",
        marginBottom: 6,
    },
    numberCol: {
        width: 18,
    },
    contentCol: {
        flex: 1,
    },
    detailRow: {
        flexDirection: "row",
    },
    detailLabel: {
        width: 155,
        fontFamily: "Helvetica-Bold",
    },
    detailValue: {
        flex: 1,
    },
    bulletRow: {
        flexDirection: "row",
        marginLeft: 20,
        marginBottom: 2,
    },
    bullet: {
        width: 14,
        textAlign: "center",
    },
    bulletText: {
        flex: 1,
        textAlign: "justify",
    },
    centerTitle: {
        fontFamily: "Helvetica-Bold",
        textAlign: "center",
        fontSize: 11,
        marginBottom: 12,
        textTransform: "uppercase",
    },
    signatureContainer: {
        marginTop: 18,
        marginBottom: 18,
    },
    signatureLineBlock: {
        marginTop: 35,
        width: 240,
        position: "relative",
    },
    signatureLine: {
        borderTopWidth: 1,
        borderTopColor: "#000000",
        paddingTop: 4,
    },
    signatureOverLine: {
        position: "absolute",
        bottom: 12,
        left: 10,
        height: 50,
        width: 140,
        objectFit: "contain",
    },
    fieldRow: {
        flexDirection: "row",
        alignItems: "flex-end",
        marginBottom: 10,
    },
    labelContainer: {
        marginRight: 6,
        fontSize: 9.5,
        width: 52,
    },
    underlineContainer: {
        borderBottomWidth: 1,
        borderBottomColor: "#000000",
        width: 180,
        minHeight: 14,
        position: "relative",
    },
    inputText: {
        fontSize: 9.5,
        paddingBottom: 2,
    },
    annexSignature: {
        position: "absolute",
        bottom: -6,
        left: 10,
        height: 45,
        width: 130,
        objectFit: "contain",
    },
    footer: {
        position: "absolute",
        bottom: 20,
        left: 40,
        right: 40,
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        fontSize: 8.5,
        color: "#444444",
    },
    footerRight: {
        fontSize: 7.5,
    },
});

const ListItem = ({ children, style }) => (
    <View style={[styles.bulletRow, style]}>
        <Text style={styles.bullet}>•</Text>
        <Text style={styles.bulletText}>{children}</Text>
    </View>
);

const PageFooter = ({ pageNumber, totalPages = 4 }) => (
    <View style={styles.footer} fixed>
        <Text>COMPANY CONFIDENTIAL</Text>
        <Text style={styles.footerRight}>
            Page {pageNumber} of {totalPages}
        </Text>
    </View>
);

const FixedTermJobOfferPDF = (data) => {
    const startDate = data?.start_date ? moment(data.start_date) : null;
    const endDate = data?.end_date ? moment(data.end_date) : null;
    const showApplicantSignature = Boolean(data?.applicant_signature);

    const calculateDuration = (start, end) => {
        if (!start || !end || !start.isValid() || !end.isValid()) {
            return "two (2) months";
        }
        const months = end.diff(start, "months", true);
        if (months >= 1) {
            const roundedMonths = Math.round(months);
            return `${numberToWords.toWords(roundedMonths)} (${roundedMonths}) ${
                roundedMonths === 1 ? "month" : "months"
            }`;
        }
        const days = end.diff(start, "days");
        return `${numberToWords.toWords(days)} (${days}) ${
            days === 1 ? "day" : "days"
        }`;
    };

    const termDuration =
        data?.term_duration || calculateDuration(startDate, endDate);

    return (
        <Document>
            {/* PAGE 1 */}
            <Page size="A4" style={styles.page}>
                <PageFooter pageNumber={1} totalPages={4} />
                <View style={styles.logoContainer}>
                    <Image style={styles.logo} src="/images/E1CXlogo.png" />
                </View>

                <View style={styles.header}>
                    <Text style={styles.headerText}>
                        {data?.date || "Date"}
                    </Text>
                    <Text style={[styles.headerText, { marginTop: 8 }]}>
                        {data?.applicant_name || "Candidate Name"}
                    </Text>
                    <Text style={styles.headerText}>
                        {data?.applicant_address || "Candidate Address"}
                    </Text>
                </View>

                <Text style={styles.paragraph}>
                    Dear{" "}
                    <Text style={styles.bold}>
                        Mr./Ms. {data?.applicant_name || "__________________"}
                    </Text>
                    ,
                </Text>

                <Text style={styles.paragraph}>
                    We are pleased to make you an offer of employment with us
                    and this letter sets forth the terms of appointment:
                </Text>

                {/* 1 - 6 */}
                <View style={styles.numberedRow}>
                    <Text style={styles.numberCol}>1.</Text>
                    <View style={[styles.contentCol, styles.detailRow]}>
                        <Text style={styles.detailLabel}>Designation:</Text>
                        <Text style={styles.detailValue}>
                            {data?.designation || " "}
                        </Text>
                    </View>
                </View>
                <View style={styles.numberedRow}>
                    <Text style={styles.numberCol}>2.</Text>
                    <View style={[styles.contentCol, styles.detailRow]}>
                        <Text style={styles.detailLabel}>Company:</Text>
                        <Text style={styles.detailValue}>
                            EmpireOne BPO Solutions, Inc.
                        </Text>
                    </View>
                </View>
                <View style={styles.numberedRow}>
                    <Text style={styles.numberCol}>3.</Text>
                    <View style={[styles.contentCol, styles.detailRow]}>
                        <Text style={styles.detailLabel}>
                            Place of Posting:
                        </Text>
                        <Text style={styles.detailValue}>
                            Any EmpireOne office as business requires
                        </Text>
                    </View>
                </View>
                <View style={styles.numberedRow}>
                    <Text style={styles.numberCol}>4.</Text>
                    <View style={[styles.contentCol, styles.detailRow]}>
                        <Text style={styles.detailLabel}>Reporting Site:</Text>
                        <Text style={styles.detailValue}>
                            {data?.reporting_site || " "}
                        </Text>
                    </View>
                </View>
                <View style={styles.numberedRow}>
                    <Text style={styles.numberCol}>5.</Text>
                    <View style={[styles.contentCol, styles.detailRow]}>
                        <Text style={styles.detailLabel}>Date of Joining:</Text>
                        <Text style={styles.detailValue}>
                            {data?.date_of_joining || " "}
                        </Text>
                    </View>
                </View>
                <View style={[styles.numberedRow, { marginBottom: 12 }]}>
                    <Text style={styles.numberCol}>6.</Text>
                    <View style={[styles.contentCol, styles.detailRow]}>
                        <Text style={styles.detailLabel}>
                            Compensation and Benefits:
                        </Text>
                        <Text style={styles.detailValue}>
                            Fixed Pay:{" "}
                            <Text style={styles.bold}>
                                Php {data?.fixed_pay || "____________"}
                            </Text>
                        </Text>
                    </View>
                </View>

                {/* 7 */}
                <View style={styles.numberedRow}>
                    <Text style={styles.numberCol}>7.</Text>
                    <View style={styles.contentCol}>
                        <Text style={[styles.bold, { marginBottom: 2 }]}>
                            Background Checks/ Pre-employment Medical Check-up/
                            Critical/ Requirements
                        </Text>
                        <Text style={styles.paragraph}>
                            Your appointment is subject to the background check
                            clearance in all aspects, any discrepancies in the
                            background/ pre-employment medical check-up will
                            lead to withdrawal of the offer. Non-completion of
                            background check within 15 days from the date of
                            hire may lead to revocation of employment offer. TA
                            will let you know of the final status of your check
                            once it is completed.
                        </Text>
                        <Text style={[styles.paragraph, { marginBottom: 4 }]}>
                            Your <Text style={styles.bold}>Start Date</Text>{" "}
                            will be dependent once you have completed and
                            submitted the following pre-employment requirements:
                        </Text>
                        <ListItem>SSS Number (E-4/1902/1905/2316)</ListItem>
                        <ListItem>Tax Identification Number (TIN)</ListItem>
                        <ListItem>
                            Philhealth Identification Number (PIN)
                        </ListItem>
                        <ListItem>Pag Ibig Number (HDMF Number)</ListItem>
                        <ListItem>NBI/police Clearance</ListItem>
                        <ListItem>Medical Exam results</ListItem>
                    </View>
                </View>

                {/* 8 */}
                <View style={[styles.numberedRow, { marginTop: 6 }]}>
                    <Text style={styles.numberCol}>8.</Text>
                    <View style={styles.contentCol}>
                        <Text style={[styles.bold, { marginBottom: 2 }]}>
                            Confidentiality
                        </Text>
                        <Text style={styles.paragraph}>
                            You are requested to maintain confidentiality on all
                            aspects of the letter at all times. You shall not
                            divulge, communicate or pass on any information
                            regarding the company, its business, customers, work
                            practices and security practices to any outsider or
                            any external vendor or contractor employed by the
                            Company.
                        </Text>
                    </View>
                </View>

                {/* 9 */}
                <View style={styles.numberedRow}>
                    <Text style={styles.numberCol}>9.</Text>
                    <View style={styles.contentCol}>
                        <Text style={[styles.bold, { marginBottom: 2 }]}>
                            Notice Period
                        </Text>
                        <Text style={styles.paragraph}>
                            The Employee may terminate his/her employment only
                            after serving the Employer a written notice duly
                            received by the Employer not less than 30 days prior
                            to the actual date of resignation, otherwise, the
                            Employee shall be liable for whatever legal damages
                            the Employer may sustain on account of
                            non-observance of the period stated herein, and
                            shall mean that the Employee agrees to forfeit any
                            salary due to him/her for such period and thereby
                            authorize the deductions in favor of the Company.
                        </Text>
                        <Text style={styles.paragraph}>
                            The Employer also reserves the right to undertake
                            such action or institute a case necessary for the
                            recovery of the liquidated damages and any amount
                            which the employer may be entitled to under the law.
                            Similarly, EmpireOne may, at any time terminate your
                            employment on the account of just cause and
                            authorized cause.
                        </Text>
                    </View>
                </View>

                {/* 10 */}
                <View style={styles.numberedRow}>
                    <Text style={styles.numberCol}>10.</Text>
                    <View style={styles.contentCol}>
                        <Text style={[styles.bold, { marginBottom: 2 }]}>
                            Employment Status
                        </Text>
                        <Text style={styles.paragraph}>
                            Employee will join the team on a fixed-term
                            employment status for a period of{" "}
                            <Text style={styles.bold}>{termDuration}</Text>.
                            His/her skills, performance, and competence will be
                            evaluated based on the standards of the Company,
                            which will determine your qualification for
                            regularization or otherwise. The management
                        </Text>
                    </View>
                </View>
            </Page>

            {/* PAGE 2 */}
            <Page size="A4" style={styles.page}>
                <PageFooter pageNumber={2} totalPages={4} />
                <View style={styles.logoContainer}>
                    <Image style={styles.logo} src="/images/E1CXlogo.png" />
                </View>

                <View style={styles.numberedRow}>
                    <Text style={styles.numberCol}></Text>
                    <View style={styles.contentCol}>
                        <Text style={styles.paragraph}>
                            of Company shall have full right to rescind this
                            employment contract at any time with due cause in
                            accordance with the labor code and in accordance
                            with due process. If employee fails the required
                            pre-employment processes, employment will be
                            discontinued and the Company shall pay worked days
                            only.
                        </Text>
                    </View>
                </View>

                {/* 11 */}
                <View style={[styles.numberedRow, { marginTop: 4 }]}>
                    <Text style={styles.numberCol}>11.</Text>
                    <View style={styles.contentCol}>
                        <Text style={[styles.bold, { marginBottom: 2 }]}>
                            Cause for Termination
                        </Text>
                        <Text style={styles.paragraph}>
                            A willful failure by the employee to substantially
                            perform his/her duties and responsibilities, breach
                            of company policies and Code of Ethics and Business
                            Conduct and the commission by the employee of theft,
                            fraud, breach of trust or any material act of
                            dishonesty involving the Company and its affiliates.
                        </Text>
                        <ListItem style={{ marginLeft: 10 }}>
                            Sharing of this information will result in
                            withdrawal of your Offer Letter
                        </ListItem>
                        <ListItem style={{ marginLeft: 10 }}>
                            A detail Employment Contract/ Appointment Letter
                            will be issued as you have joined the Organization
                        </ListItem>
                        <ListItem style={{ marginLeft: 10 }}>
                            The Annexure I needs to be accepted and signed along
                            with this Offer Letter
                        </ListItem>
                    </View>
                </View>

                <Text style={[styles.paragraph, { marginTop: 14 }]}>
                    Please report to any HR personnel for your orientation and
                    on-boarding procedures, submission of requirements and for
                    the formalization of Employment Contract once you qualify
                    for the position. For any concerns, please contact the HR
                    through the Talent Acquisition Team at
                    careers@empireonegroup.com.
                </Text>

                <Text style={[styles.paragraph, styles.bold]}>
                    Note that this is NOT the actual employment contract and
                    should never be considered as such. Nor should it be used as
                    a replacement for your actual employment contract with
                    EmpireOne. Your actual employment contract will be served to
                    you upon the commencement of your employment with the
                    Company.
                </Text>

                <Text style={styles.paragraph}>
                    We look forward to having you on board with Team EmpireOne!
                </Text>
                <View style={styles.signatureContainer}>
                    <Text style={{ marginBottom: 10 }}>Very truly yours,</Text>

                    {data?.talent_acquisition_manager_signature && (
                        <Image
                            src={data?.talent_acquisition_manager_signature}
                            style={{
                                width: 120,
                                height: 45,
                                objectFit: "contain",
                                marginBottom: -8, // pulls the name slightly closer to the signature
                            }}
                        />
                    )}

                    <Text style={styles.bold}>
                        {data?.talent_acquisition_manager ||
                            "Anabelle Marie Ubaldo"}
                    </Text>
                    <Text>Talent Acquisition Head</Text>
                </View>
                <View style={{ marginTop: 12 }}>
                    <Text style={styles.paragraph}>
                        I hereby accept the above offer on the terms and
                        conditions outlined.
                    </Text>
                    <View style={styles.signatureLineBlock}>
                        {showApplicantSignature && (
                            <Image
                                style={styles.signatureOverLine}
                                src={data.applicant_signature}
                            />
                        )}
                        <View style={styles.signatureLine}>
                            <Text style={{ fontSize: 9 }}>
                                Signature over Printed Name / Date
                            </Text>
                        </View>
                    </View>
                </View>
            </Page>

            {/* PAGE 3 - ANNEXURE I */}
            <Page size="A4" style={styles.page}>
                <PageFooter pageNumber={3} totalPages={4} />
                <View style={styles.logoContainer}>
                    <Image style={styles.logo} src="/images/E1CXlogo.png" />
                </View>

                <Text style={styles.centerTitle}>ANNEXURE I</Text>
                <Text style={[styles.centerTitle, { marginBottom: 22 }]}>
                    SCHEDULE OF BENEFITS
                </Text>

                <View style={[styles.detailRow, { marginBottom: 16 }]}>
                    <Text style={styles.detailLabel}>
                        Government Mandated Benefits
                    </Text>
                    <Text style={styles.detailValue}>as applicable</Text>
                </View>

                <Text style={[styles.bold, { marginBottom: 4 }]}>Note:</Text>
                <ListItem>
                    All benefits are subject to annual review and may be
                    amended, abrogated, modified, rescinded/reinstated by the
                    Company from time to time
                </ListItem>
                <ListItem>
                    All Philippines government mandated benefits will be
                    provided as applicable
                </ListItem>

                <View style={{ marginTop: 22 }}>
                    <Text style={styles.paragraph}>
                        I hereby accept the above schedule of benefits on the
                        terms and conditions outlined.
                    </Text>

                    <View style={{ marginTop: 14 }}>
                        <View style={styles.fieldRow}>
                            <Text style={styles.labelContainer}>Name:</Text>
                            <View style={styles.underlineContainer}>
                                <Text style={styles.inputText}>
                                    {data?.applicant_name || " "}
                                </Text>
                            </View>
                        </View>

                        <View style={styles.fieldRow}>
                            <Text style={styles.labelContainer}>
                                Signature:
                            </Text>
                            <View style={styles.underlineContainer}>
                                {showApplicantSignature && (
                                    <Image
                                        style={styles.annexSignature}
                                        src={data.applicant_signature}
                                    />
                                )}
                            </View>
                        </View>

                        <View style={styles.fieldRow}>
                            <Text style={styles.labelContainer}>Date:</Text>
                            <View style={styles.underlineContainer}>
                                <Text style={styles.inputText}>
                                    {data?.date || " "}
                                </Text>
                            </View>
                        </View>
                    </View>
                </View>
            </Page>

            {/* PAGE 4 - ANNEXURE II */}
            <Page size="A4" style={styles.page}>
                <PageFooter pageNumber={4} totalPages={4} />
                <View style={styles.logoContainer}>
                    <Image style={styles.logo} src="/images/E1CXlogo.png" />
                </View>

                <Text style={[styles.centerTitle, { textTransform: "none" }]}>
                    Annexure II
                </Text>
                <Text style={[styles.centerTitle, { marginBottom: 18 }]}>
                    PERSONAL INFORMATION AS REQUIRED UNDER DATA PRIVACY ACT 2012
                    (RA10173)
                </Text>

                <Text style={styles.paragraph}>
                    I confirm that I am voluntarily sharing my personal
                    information with EmpireOne’s duly authorized representative
                    for the following purposes:
                </Text>

                <ListItem>
                    Validating my Curriculum Vitae and retaining records on the
                    same for any future reference / verification
                </ListItem>
                <ListItem>
                    Processing my job application including background
                    verification check and medical checks
                </ListItem>
                <ListItem>
                    Employment-related actions including record keeping,
                    processing compensation and benefits and any action required
                    in the context of my employment with EmpireOne
                </ListItem>

                <Text style={[styles.paragraph, { marginTop: 12 }]}>
                    In this context, I also agree to the retention of such
                    Personal Information by EmpireOne for any future reference/
                    verification and authorize EmpireOne to transfer the same to
                    a third party.
                </Text>
                <Text style={styles.paragraph}>
                    I understand the Personal Information means any information
                    relating to me that is available with EmpireOne and is
                    capable of identifying me.
                </Text>

                <View style={{ marginTop: 18 }}>
                    <View style={styles.fieldRow}>
                        <Text style={styles.labelContainer}>Name:</Text>
                        <View style={styles.underlineContainer}>
                            <Text style={styles.inputText}>
                                {data?.applicant_name || " "}
                            </Text>
                        </View>
                    </View>

                    <View style={styles.fieldRow}>
                        <Text style={styles.labelContainer}>Signature:</Text>
                        <View style={styles.underlineContainer}>
                            {showApplicantSignature && (
                                <Image
                                    style={styles.annexSignature}
                                    src={data.applicant_signature}
                                />
                            )}
                        </View>
                    </View>

                    <View style={styles.fieldRow}>
                        <Text style={styles.labelContainer}>Date:</Text>
                        <View style={styles.underlineContainer}>
                            <Text style={styles.inputText}>
                                {data?.date || " "}
                            </Text>
                        </View>
                    </View>
                </View>
            </Page>
        </Document>
    );
};

export default function FixedTermJobOffer({ name, type, applicant_signature }) {
    const { job_offer } = useSelector((store) => store.applicants);
    const { document } = useSelector((store) => store.app);
    const { props } = usePage();
    const dispatch = useDispatch();

    useEffect(() => {
        dispatch(
            setDocument({
                ...document,
                name: name,
                type: type,
            }),
        );
    }, []);

    const currentUser = props?.auth?.user;
    const hasSignature = Boolean(applicant_signature);
    const isOwner =
        job_offer?.user_id != null &&
        currentUser?.id != null &&
        String(job_offer.user_id) === String(currentUser.id);
    const isPending =
        String(job_offer?.status ?? "")
            .trim()
            .toLowerCase() === "pending";
    const showApplicantSignature = hasSignature && isOwner && isPending;

    const rawData = {
        date: job_offer?.created_at
            ? moment(job_offer.created_at).format("LL")
            : "",
        start_date: job_offer?.start_date,
        end_date:
            job_offer?.end_date ||
            job_offer?.job_application?.job_posting?.job_requisition?.end_date,
        date_of_joining: job_offer?.start_date
            ? moment(job_offer.start_date).format("LL")
            : "",
        designation:
            job_offer?.job_application?.job_posting?.job_requisition?.title ||
            "",
        reporting_site:
            job_offer?.job_application?.job_posting?.job_requisition?.site
                ?.name ||
            job_offer?.job_application?.job_posting?.job_requisition?.location
                ?.name ||
            "",
        applicant_name: capitalizeName(
            `${job_offer?.user?.personal_information?.first_name || ""} ${job_offer?.user?.personal_information?.last_name || ""}`,
        ),
        applicant_address:
            `${job_offer?.user?.personal_information?.street || ""} ${job_offer?.user?.personal_information?.city || ""} ${job_offer?.user?.personal_information?.province || ""} ${job_offer?.user?.personal_information?.zip_code || ""}`.trim(),
        applicant_signature: showApplicantSignature
            ? applicant_signature
            : null,
        fixed_pay: peso_format(job_offer?.salary || 0),
        talent_acquisition_manager:
            `${job_offer?.manager?.personal_information?.first_name || ""} ${job_offer?.manager?.personal_information?.last_name || ""}`.trim(),
        talent_acquisition_manager_signature:
            job_offer?.manager?.account_employee?.signature,
    };

    return (
        <PDFLoader pdf={<FixedTermJobOfferPDF {...rawData} />} width="w-full" />
    );
}
