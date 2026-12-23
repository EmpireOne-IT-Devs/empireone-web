import React from "react";
import {
    Document,
    Page,
    Text,
    View,
    StyleSheet,
    Image,
} from "@react-pdf/renderer";
import moment from "moment";
import PDFLoader from "@/app/_components/pdf-loader";
import numberToWords from "number-to-words";

const styles = StyleSheet.create({
    page: {
        padding: 50,
        paddingTop: 28,
        paddingBottom: 55,
        fontFamily: "Times-Roman",
        fontSize: 9.5,
        position: "relative",
    },
    logoContainer: {
        alignItems: "center",
        marginBottom: 10,
    },
    logo: {
        width: 120,
        height: 45,
        objectFit: "contain",
    },
    title: {
        fontFamily: "Times-Bold",
        fontSize: 10.5,
        textAlign: "center",
        textTransform: "uppercase",
        marginBottom: 16,
    },
    text: {
        fontSize: 9.5,
        marginBottom: 10,
        lineHeight: 1.45,
        textAlign: "left",
    },
    bold: {
        fontFamily: "Times-Bold",
    },
    underline: {
        textDecoration: "underline",
    },
    sectionTitle: {
        fontFamily: "Times-Bold",
        fontSize: 9.5,
        marginTop: 12,
        marginBottom: 8,
    },
    listIndent: {
        marginLeft: 20,
        marginBottom: 4,
    },
    bulletIndent: {
        marginLeft: 18,
        marginBottom: 2,
    },
    signatureRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        marginTop: 40,
    },
    signatureBlock: {
        width: "44%",
        position: "relative",
    },
    signatureLineRow: {
        flexDirection: "row",
        alignItems: "flex-end",
        marginBottom: 4,
    },
    signatureLine: {
        borderBottomWidth: 1,
        borderBottomColor: "#000000",
        flex: 1,
        marginLeft: 4,
    },
    signatureImage: {
        position: "absolute",
        bottom: 62,
        left: 24,
        height: 42,
        width: 120,
        objectFit: "contain",
    },
    disclaimer: {
        position: "absolute",
        bottom: 24,
        left: 50,
        right: 50,
        fontSize: 7,
        fontFamily: "Times-Italic",
        color: "#333333",
        lineHeight: 1.35,
    },
});

const formatHtmlText = (htmlString) => {
    if (!htmlString) return "";
    return htmlString
        .replace(/<br\s*[\/]?>/gi, "\n")
        .replace(/<\/p>/gi, "\n\n")
        .replace(/<\/li>/gi, "\n")
        .replace(/<li[^>]*>/gi, "• ")
        .replace(/<[^>]+>/g, "")
        .replace(/&nbsp;/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .trim();
};

const PageFooter = () => (
    <Text style={styles.disclaimer}>
        <Text style={styles.bold}>Disclaimer:</Text>
        {"\n"}
        This document and its contents are the property of EmpireOne BPO
        Solutions, Inc. and are intended for internal use only. Unauthorized
        reproduction, disclosure, or distribution of this material, in whole or
        in part, without prior written permission from the company is strictly
        prohibited.
    </Text>
);

const FixedTermContractPDF = ({ data }) => {
    const signedDate = data?.contract_signed_at
        ? moment(data.contract_signed_at)
        : null;
    const signedDay = signedDate ? signedDate.format("Do") : "______";
    const signedMonth = signedDate
        ? signedDate.format("MMMM")
        : "____________________";
    const signedYear = signedDate ? signedDate.format("YYYY") : "2026";

    const startDate = data?.started_at ? moment(data.started_at) : null;
    const endDate = data?.end_at ? moment(data.end_at) : null;

    const calculateDuration = (start, end) => {
        if (!start || !end || !start.isValid() || !end.isValid())
            return "two (2) months";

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
    const salaryInFigures = Number(data?.salary || 0).toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });

    const responsibilitiesText = formatHtmlText(
        data?.job_requisition?.responsibilities || data?.responsibilities,
    );
    const qualificationsText = formatHtmlText(
        data?.job_requisition?.qualifications || data?.qualifications,
    );
    const hasJobDescription = Boolean(
        responsibilitiesText || qualificationsText,
    );

    return (
        <Document>
            {/* PAGE 1 */}
            <Page size="A4" style={styles.page}>
                <PageFooter />
                <View style={styles.logoContainer}>
                    <Image style={styles.logo} src="/images/E1CXlogo.png" />
                </View>

                <Text style={styles.title}>FIXED-TERM EMPLOYMENT CONTRACT</Text>

                <Text style={styles.text}>
                    This Fixed-Term Employment Agreement is made and entered
                    into this <Text style={styles.underline}>{signedDay}</Text>{" "}
                    day of <Text style={styles.underline}>{signedMonth}</Text>{" "}
                    <Text style={styles.underline}>{signedYear}</Text>, by and
                    between:
                </Text>

                <Text style={[styles.text, { marginTop: 6 }]}>
                    EmpireOne BPO Solutions, Inc., a company duly organized and
                    existing under the laws of the Republic of the Philippines,
                    with principal office at EmpireOne Bldg., S. Carmona St.,
                    Brgy. VI, San Carlos City, Negros Occidental (hereinafter
                    referred to as the “Employer”);
                </Text>

                <Text style={[styles.text, { marginVertical: 4 }]}>
                    – and –
                </Text>

                <Text style={styles.text}>
                    <Text style={styles.bold}>
                        {data?.employee_name || "[Candidate’s Name ]"}
                    </Text>
                    , of legal age, Filipino, and a resident of{" "}
                    {data?.city_address || "San Carlos City, Negros Occidental"}{" "}
                    (hereinafter referred to as the “Employee”).
                </Text>

                <Text style={[styles.text, { marginTop: 8 }]}>WITNESSETH:</Text>

                <Text style={styles.text}>
                    WHEREAS, the Employer is engaged in the business of Business
                    Process Outsourcing;
                </Text>

                <Text style={styles.text}>
                    WHEREAS, the Employee has signified willingness to render
                    services for the Employer under terms and conditions that
                    are temporary in nature and tied to the duration of a client
                    program;
                </Text>

                <Text style={styles.text}>
                    NOW, THEREFORE, in consideration of the foregoing premises,
                    the parties hereby agree as follows:
                </Text>

                <Text style={styles.sectionTitle}>1. Position and Scope</Text>

                <Text style={styles.text}>
                    The Employee shall be employed as{" "}
                    <Text style={styles.bold}>
                        {data?.position || data?.job_requisition?.title || ""}
                    </Text>
                    , reporting to{" "}
                    <Text style={styles.bold}>
                        {data?.reported_to || "[ Reporting To ]"}
                    </Text>
                    . The employee agrees to faithfully and diligently perform
                    the duties described in Annex A, and such other tasks may be
                    lawfully assigned by the Employer, consistent with
                    operational needs.
                </Text>

                <Text style={styles.text}>
                    The Employee shall render work for a minimum of forty (40)
                    hours per week depending on client and operational demand.
                    The specific weekly schedule shall be determined and
                    assigned by the Employer as needed, provided that hours
                    shall remain within the range stated herein.
                </Text>
            </Page>

            {/* PAGE 2 */}
            <Page size="A4" style={styles.page}>
                <PageFooter />
                <View style={styles.logoContainer}>
                    <Image style={styles.logo} src="/images/E1CXlogo.png" />
                </View>

                <Text style={[styles.sectionTitle, { marginTop: 4 }]}>
                    2. Term of Employment
                </Text>
                <Text style={[styles.text, styles.listIndent]}>
                    a. The employment is for a fixed term of{" "}
                    <Text style={styles.bold}>{termDuration}</Text>, beginning{" "}
                    <Text style={styles.bold}>
                        {startDate && startDate.isValid()
                            ? startDate.format("LL")
                            : "________________"}
                    </Text>{" "}
                    and ending{" "}
                    <Text style={styles.bold}>
                        {endDate && endDate.isValid()
                            ? endDate.format("LL")
                            : "________________"}
                    </Text>
                    , unless earlier terminated in accordance with this Contract
                    or the Labor Code.
                </Text>
                <Text style={[styles.text, styles.listIndent]}>
                    b. This fixed-term arrangement is mutually agreed upon by
                    both parties and is not intended to circumvent the
                    employee’s right to security of tenure.
                </Text>
                <Text style={[styles.text, styles.listIndent]}>
                    c. The contract shall automatically expire upon the lapse of
                    the agreed term (including any valid extension), without
                    need of further notice, unless renewed in writing by both
                    parties.
                </Text>

                <Text style={styles.sectionTitle}>
                    3. Compensation and Benefits
                </Text>
                <Text style={[styles.text, styles.listIndent]}>
                    a. The Employee shall receive a gross monthly salary of{" "}
                    <Text style={styles.bold}>{salaryInFigures}</Text>, payable
                    semi-monthly and subject to applicable government
                    deductions.
                </Text>
                <Text style={[styles.text, styles.listIndent]}>
                    b. The Employee shall be entitled only to statutory benefits
                    during the contract period.
                </Text>

                <Text style={styles.sectionTitle}>4. Voluntary Agreement</Text>
                <Text style={[styles.text, { marginBottom: 4 }]}>
                    The Employee confirms that:
                </Text>
                <Text style={[styles.text, styles.bulletIndent]}>
                    - This fixed term was voluntarily agreed upon;
                </Text>
                <Text style={[styles.text, styles.bulletIndent]}>
                    - The nature of the role was clearly explained;
                </Text>
                <Text style={[styles.text, styles.bulletIndent]}>
                    - The Employee fully understands that the position is
                    temporary and project-based.
                </Text>

                <Text style={styles.sectionTitle}>5. Termination</Text>
                <Text style={styles.text}>
                    The Employer may pre-terminate the contract only for just
                    cause.
                </Text>

                <Text style={styles.sectionTitle}>
                    6. Confidentiality and Non-Disclosure
                </Text>
                <Text style={styles.text}>
                    The Employee agrees to maintain the confidentiality of all
                    company data, systems, and proprietary information during
                    and after the term of employment. Breach of this obligation
                    may result in legal action and damages.
                </Text>

                <Text style={styles.sectionTitle}>7. Severability</Text>
                <Text style={styles.text}>
                    If any part of this Agreement is declared invalid, the
                    remaining provisions shall remain in effect.
                </Text>
            </Page>

            {/* PAGE 3 */}
            <Page size="A4" style={styles.page}>
                <PageFooter />
                <View style={styles.logoContainer}>
                    <Image style={styles.logo} src="/images/E1CXlogo.png" />
                </View>

                <Text style={[styles.sectionTitle, { marginTop: 4 }]}>
                    8. Governing Law
                </Text>
                <Text style={styles.text}>
                    This Agreement shall be governed by and construed in
                    accordance with the laws of the Republic of the Philippines.
                </Text>

                <Text style={styles.sectionTitle}>9. Notice</Text>
                <Text style={styles.text}>
                    Any notice required to be given hereunder shall be deemed to
                    have been properly given if delivered personally or sent by
                    pre-paid registered mail as follows:
                </Text>
                <Text style={[styles.text, { marginBottom: 4 }]}>
                    A. to the Employee:{" "}
                    <Text style={styles.bold}>
                        {data?.full_address ||
                            "[ insert address of candidate ]"}
                    </Text>
                </Text>
                <Text style={styles.text}>
                    B. to the Employer:{" "}
                    <Text style={styles.bold}>
                        EmpireOne Bldg., S. Carmona St., Brgy. VI, San Carlos
                        City, Negros Occidental
                    </Text>
                </Text>
                <Text style={[styles.text, { marginTop: 6 }]}>
                    and if sent by registered mail shall be deemed to have been
                    received on the 4th business day of uninterrupted postal
                    service following the date of mailing. Either party may
                    change its address for notice at any time, by giving notice
                    to the other party pursuant to the provisions of this
                    agreement.
                </Text>

                <Text style={styles.sectionTitle}>
                    10. Interpretation of Agreement
                </Text>
                <Text style={styles.text}>
                    The validity, interpretation, construction and performance
                    of this agreement shall be governed by the Laws of the
                    Republic of the Philippines. This agreement shall be
                    interpreted with all necessary changes in gender and in
                    number as the context may require and shall inure to the
                    benefit of and be binding upon the respective successors and
                    assigns of the parties hereto.
                </Text>

                <Text style={[styles.text, { marginTop: 12 }]}>
                    IN WITNESS WHEREOF, the parties have executed this Agreement
                    as of{" "}
                    <Text style={styles.bold}>
                        {data?.contract_signed_at
                            ? moment(data.contract_signed_at).format("LL")
                            : "[Acceptance Date]"}
                    </Text>
                    .
                </Text>

                <Text style={[styles.text, { marginTop: 8 }]}>
                    EMPIREONE BPO SOLUTIONS INC.
                </Text>

                <View style={styles.signatureRow}>
                    <View style={styles.signatureBlock}>
                        {data?.employer_signature && (
                            <Image
                                style={styles.signatureImage}
                                src={data.employer_signature}
                            />
                        )}
                        <View style={styles.signatureLineRow}>
                            <Text style={{ fontSize: 9.5 }}>By:</Text>
                            <View style={styles.signatureLine} />
                        </View>
                        <Text
                            style={[
                                styles.text,
                                {
                                    textAlign: "center",
                                    marginBottom: 1,
                                    lineHeight: 1.25,
                                },
                            ]}
                        >
                            {data?.employer_name || "ANABELLE MARIE UBALDO"}
                        </Text>
                        <Text
                            style={[
                                styles.text,
                                {
                                    textAlign: "center",
                                    marginBottom: 24,
                                    lineHeight: 1.25,
                                },
                            ]}
                        >
                            {data?.employer_position ||
                                "Talent Acquisition Head"}
                        </Text>
                        <View style={styles.signatureLineRow}>
                            <Text style={{ fontSize: 9.5 }}>Date:</Text>
                            <View style={styles.signatureLine} />
                        </View>
                    </View>

                    <View style={styles.signatureBlock}>
                        {data?.signature && (
                            <Image
                                style={styles.signatureImage}
                                src={data.signature}
                            />
                        )}
                        <View style={styles.signatureLineRow}>
                            <Text style={{ fontSize: 9.5 }}>By:</Text>
                            <View style={styles.signatureLine} />
                        </View>
                        <Text
                            style={[
                                styles.text,
                                {
                                    textAlign: "center",
                                    marginBottom: 38,
                                    lineHeight: 1.25,
                                },
                            ]}
                        >
                            {data?.employee_name || "[ Candidate’s Name ]"}
                        </Text>
                        <View style={styles.signatureLineRow}>
                            <Text style={{ fontSize: 9.5 }}>Date:</Text>
                            <View style={styles.signatureLine} />
                        </View>
                    </View>
                </View>
            </Page>

            {/* PAGE 4 - JOB DESCRIPTION */}
            <Page size="A4" style={styles.page}>
                <PageFooter />
                <View style={styles.logoContainer}>
                    <Image style={styles.logo} src="/images/E1CXlogo.png" />
                </View>

                {hasJobDescription ? (
                    <>
                        {responsibilitiesText ? (
                            <>
                                <Text style={styles.sectionTitle}>
                                    Responsibilities:
                                </Text>
                                <Text style={styles.text}>
                                    {responsibilitiesText}
                                </Text>
                            </>
                        ) : null}
                        {qualificationsText ? (
                            <>
                                <Text style={styles.sectionTitle}>
                                    Qualifications:
                                </Text>
                                <Text style={styles.text}>
                                    {qualificationsText}
                                </Text>
                            </>
                        ) : null}
                    </>
                ) : (
                    <Text style={styles.text}>
                        Insert Job Description from system
                    </Text>
                )}
            </Page>
        </Document>
    );
};

export default function FixedTermContract({ data }) {
    return (
        <PDFLoader pdf={<FixedTermContractPDF data={data} />} width="w-full" />
    );
}