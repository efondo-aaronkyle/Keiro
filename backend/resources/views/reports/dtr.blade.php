<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>{{ $title }}</title>
    <style>
        body {
            font-family: DejaVu Sans, Arial, sans-serif;
            color: #18181b;
            font-size: 11px;
            line-height: 1.45;
            margin: 24px;
        }
        .header {
            border-bottom: 2px solid #18181b;
            padding-bottom: 10px;
            margin-bottom: 16px;
        }
        .brand {
            font-size: 18px;
            font-weight: bold;
            letter-spacing: -0.3px;
            margin: 0;
        }
        .subtitle {
            color: #52525b;
            font-size: 10px;
            margin: 2px 0 0 0;
        }
        .meta-grid {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 16px;
        }
        .meta-grid td {
            padding: 4px 8px 4px 0;
            vertical-align: top;
        }
        .meta-label {
            color: #52525b;
            font-weight: bold;
            width: 18%;
        }
        table.dtr {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 18px;
        }
        table.dtr th, table.dtr td {
            border: 1px solid #d4d4d8;
            padding: 6px 8px;
            text-align: left;
        }
        table.dtr th {
            background-color: #f4f4f5;
            font-weight: bold;
            font-size: 10px;
            text-transform: uppercase;
        }
        .mono {
            font-family: DejaVu Sans Mono, monospace;
        }
        .right {
            text-align: right;
        }
        .summary-box {
            border: 1px solid #18181b;
            padding: 10px 12px;
            margin-bottom: 28px;
            background-color: #fafafa;
        }
        .signatures {
            width: 100%;
            border-collapse: collapse;
            margin-top: 32px;
        }
        .signatures td {
            width: 50%;
            padding-right: 28px;
            vertical-align: bottom;
        }
        .sig-line {
            border-top: 1px solid #18181b;
            margin-top: 36px;
            padding-top: 4px;
            font-weight: bold;
        }
        .sig-role {
            color: #52525b;
            font-size: 10px;
        }
    </style>
</head>
<body>
    <div class="header">
        <p class="brand">Keiro — Official OJT Daily Time Record (DTR)</p>
        <p class="subtitle">
            Period: {{ $fromDate }} to {{ $toDate }} · Timezone: {{ $timezone }}
        </p>
    </div>

    <table class="meta-grid">
        <tr>
            <td class="meta-label">Intern Name:</td>
            <td>{{ $metadata['intern_name'] ?? '' }}</td>
            <td class="meta-label">Company:</td>
            <td>{{ $metadata['company_name'] ?: 'N/A' }}</td>
        </tr>
        <tr>
            <td class="meta-label">Role:</td>
            <td>{{ $metadata['role_title'] ?? 'Software Developer Intern' }}</td>
            <td class="meta-label">Supervisor:</td>
            <td>{{ $metadata['supervisor_name'] ?: 'N/A' }}</td>
        </tr>
    </table>

    <table class="dtr">
        <thead>
            <tr>
                <th>Date</th>
                <th>Time In</th>
                <th>Time Out</th>
                <th class="right">Break</th>
                <th class="right">Net Duration</th>
                <th>Accomplishment Summary</th>
            </tr>
        </thead>
        <tbody>
            @forelse ($rows as $row)
                <tr>
                    <td class="mono">{{ $row['work_date'] }}</td>
                    <td class="mono">{{ $row['clock_in_local'] }}</td>
                    <td class="mono">{{ $row['clock_out_local'] }}</td>
                    <td class="mono right">{{ $row['break_minutes'] }}m</td>
                    <td class="mono right"><strong>{{ $row['net_formatted'] }}</strong></td>
                    <td>{{ $row['summary_note'] ?: '—' }}</td>
                </tr>
            @empty
                <tr>
                    <td colspan="6" style="text-align: center; color: #71717a; padding: 14px;">
                        No shifts recorded during this date range.
                    </td>
                </tr>
            @endforelse
        </tbody>
    </table>

    <div class="summary-box">
        <strong>Period Total:</strong> <span class="mono">{{ $metadata['period_total_formatted'] ?? '00h 00m' }}</span>
        &nbsp;|&nbsp;
        <strong>Cumulative OJT Progress:</strong>
        <span class="mono">{{ $metadata['cumulative_formatted'] ?? '00h 00m' }} / {{ $metadata['required_formatted'] ?? '500h 00m' }}</span>
        ({{ $metadata['completion_percent'] ?? 0 }}%)
    </div>

    <table class="signatures">
        <tr>
            <td>
                <div class="sig-line">{{ $metadata['intern_name'] ?? 'Intern Signature' }}</div>
                <div class="sig-role">Student Intern</div>
            </td>
            <td>
                <div class="sig-line">{{ $metadata['supervisor_name'] ?: 'Supervisor Signature' }}</div>
                <div class="sig-role">Immediate Supervisor / Mentor</div>
            </td>
        </tr>
    </table>
</body>
</html>
