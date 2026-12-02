<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>{{ $subject }}</title>
</head>
<body style="margin:0; padding:0; background-color:#f4f5f9; font-family:Arial, Helvetica, sans-serif; color:#1f2937;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f4f5f9;">
        <tr>
            <td align="center" style="padding:32px 16px;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"
                    style="max-width:600px; background-color:#ffffff; border:1px solid #e5e7eb; border-radius:12px;">
                    <tr>
                        <td style="padding:24px; background-color:#5b21b6; color:#ffffff;">
                            <p style="margin:0; font-size:19px; font-weight:bold;">EMPIREONECX</p>
                            <p style="margin:6px 0 0; color:#ddd6fe; font-size:12px;">Asset Accountability</p>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:32px 24px;">
                            <h1 style="margin:0 0 16px; color:#111827; font-size:24px; line-height:1.3;">{{ $subject }}</h1>
                            <p style="margin:0 0 16px; color:#4b5563; font-size:14px;">
                                <strong>Reference:</strong> {{ $reference }}
                            </p>
                            <p style="margin:0 0 16px; color:#4b5563; font-size:15px; line-height:1.6;">
                                Your Asset Accountability Form is ready for review. Please sign in to your account, review the form, and acknowledge it.
                            </p>
                            <p style="margin:24px 0; text-align:center;">
                                <a href="{{ $url }}" style="display:inline-block; padding:14px 24px; background-color:#6d28d9; border-radius:7px; color:#ffffff; font-size:15px; font-weight:bold; text-decoration:none;">
                                    Review Asset Accountability Form
                                </a>
                            </p>
                            <p style="margin:0; color:#6b7280; font-size:12px; line-height:1.6;">
                                This link is for the assigned employee. If you have questions, contact your asset custodian.
                            </p>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:20px 24px; border-top:1px solid #e5e7eb; color:#6b7280; font-size:12px; line-height:1.6; text-align:center;">
                            This is an automated notification. Please do not reply directly to this email.
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
