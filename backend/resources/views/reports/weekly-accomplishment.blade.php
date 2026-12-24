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
            line-height: 1.48;
            margin: 24px;
        }
        .header {
            border-bottom: 2px solid #18181b;
            padding-bottom: 10px;
            margin-bottom: 14px;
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
            margin: 3px 0 0 0;
        }
        .meta-grid {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 14px;
        }
        .meta-grid td {
            padding: 3px 8px 3px 0;
            vertical-align: top;
        }
        .meta-label {
            color: #52525b;
            font-weight: bold;
            width: 16%;
        }
        .stats-bar {
            width: 100%;
            border-collapse: collapse;
            border: 1px solid #18181b;
            background-color: #fafafa;
            margin-bottom: 16px;
        }
        .stats-bar td {
            width: 33.33%;
            padding: 8px 10px;
            border-right: 1px solid #d4d4d8;
            vertical-align: top;
        }
        .stats-bar td:last-child {
            border-right: none;
        }
        .stat-label {
            font-size: 9px;
            text-transform: uppercase;
            color: #52525b;
            letter-spacing: 0.4px;
        }
        .stat-value {
            font-family: DejaVu Sans Mono, monospace;
            font-size: 13px;
            font-weight: bold;
            margin-top: 2px;
        }
        .section-title {
            font-size: 11px;
            font-weight: bold;
            text-transform: uppercase;
            letter-spacing: 0.4px;
            border-bottom: 1px solid #d4d4d8;
            padding-bottom: 4px;
            margin: 14px 0 8px 0;
        }
        .prose {
            margin: 0 0 10px 0;
            white-space: pre-line;
        }
        ul.bullets {
            margin: 0 0 12px 0;
            padding-left: 18px;
        }
        ul.bullets li {
            margin-bottom: 4px;
        }
        table.activity {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 14px;
        }
        table.activity th, table.activity td {
            border: 1px solid #d4d4d8;
            padding: 6px 8px;
            text-align: left;
            vertical-align: top;
        }
        table.activity th {
            background-color: #f4f4f5;
            font-weight: bold;
            font-size: 9.5px;
            text-transform: uppercase;
        }
        .mono {
            font-family: DejaVu Sans Mono, monospace;
        }
        .right {
            text-align: right;
        }
        .two-col {
            width: 100%;
            border-collapse: collapse;
            margin-top: 6px;
            margin-bottom: 18px;
        }
        .two-col td {
            width: 50%;
            vertical-align: top;
            border: 1px solid #d4d4d8;
            padding: 8px 10px;
            background-color: #fafafa;
        }
        .box-label {
            font-size: 9.5px;
            font-weight: bold;
            text-transform: uppercase;
            color: #52525b;
            margin-bottom: 4px;
        }
        .signatures {
            width: 100%;
            border-collapse: collapse;
            margin-top: 26px;
        }
        .signatures td {
            width: 50%;
            padding-right: 28px;
            vertical-align: bottom;
        }
        .sig-line {
            border-top: 1px solid #18181b;
            margin-top: 34px;
            padding-top: 4px;
            font-weight: bold;
        }
        .sig-role {
            color: #52525b;
            font-size: 10px;
        }
        .muted {
            color: #71717a;
        }
    </style>
</head>
<body>
    <div class="header">
        <p class="brand">Keiro — Weekly Accomplishment Report</p>
        <p class="subtitle">
            {{ $metadata['week_label'] ?: ($fromDate . ' to ' . $toDate) }}
            · Period: {{ $fromDate }} to {{ $toDate }} · Timezone: {{ $timezone }}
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

    <table class="stats-bar">
        <tr>
            <td>
                <div class="stat-label">Hours This Week</div>
                <div class="stat-value">{{ $metadata['week_total_formatted'] ?? '00h 00m' }}</div>
            </td>
            <td>
                <div class="stat-label">Days Worked</div>
                <div class="stat-value">{{ $metadata['days_worked'] ?? 0 }} {{ ($metadata['days_worked'] ?? 0) === 1 ? 'day' : 'days' }}</div>
            </td>
            <td>
                <div class="stat-label">Overall Progress</div>
                <div class="stat-value">
                    {{ $metadata['cumulative_formatted'] ?? '00h 00m' }} / {{ $metadata['required_formatted'] ?? '500h 00m' }}
                    ({{ $metadata['completion_percent'] ?? 0 }}%)
                </div>
            </td>
        </tr>
    </table>

    <div class="section-title">Weekly Summary</div>
    <p class="prose">
        {{ $metadata['executive_summary'] ?: 'Completed scheduled internship shifts and daily engineering deliverables for this period.' }}
    </p>

    <div class="section-title">Key Accomplishments</div>
    @if (!empty($metadata['key_accomplishments']))
        <ul class="bullets">
            @foreach ($metadata['key_accomplishments'] as $item)
                <li>{{ $item }}</li>
            @endforeach
        </ul>
    @else
        <p class="prose muted">No specific accomplishments listed for this week.</p>
    @endif

    <div class="section-title">Daily Activity Breakdown</div>
    <table class="activity">
        <thead>
            <tr>
                <th style="width: 18%;">Date</th>
                <th class="right" style="width: 15%;">Hours</th>
                <th>Work Completed &amp; Standup Notes</th>
            </tr>
        </thead>
        <tbody>
            @forelse ($rows as $row)
                <tr>
                    <td class="mono">
                        {{ $row['date'] }}<br>
                        <span class="muted">{{ $row['weekday'] }}</span>
                    </td>
                    <td class="mono right"><strong>{{ $row['hours_formatted'] }}</strong></td>
                    <td>{{ $row['activity'] ?: '—' }}</td>
                </tr>
            @empty
                <tr>
                    <td colspan="3" style="text-align: center; color: #71717a; padding: 12px;">
                        No shifts or standups recorded during this week.
                    </td>
                </tr>
            @endforelse
        </tbody>
    </table>

    <table class="two-col">
        <tr>
            <td>
                <div class="box-label">Challenges &amp; Learnings</div>
                <div class="prose" style="margin-bottom: 0;">{{ $metadata['challenges'] ?: 'None reported this week.' }}</div>
            </td>
            <td>
                <div class="box-label">Plan for Next Week</div>
                <div class="prose" style="margin-bottom: 0;">{{ $metadata['next_week_plan'] ?: 'Continue scheduled tasks and sprint deliverables.' }}</div>
            </td>
        </tr>
    </table>

    <table class="signatures">
        <tr>
            <td>
                <div class="sig-line">{{ $metadata['intern_name'] ?? 'Intern Signature' }}</div>
                <div class="sig-role">Prepared by · Student Intern</div>
            </td>
            <td>
                <div class="sig-line">{{ $metadata['supervisor_name'] ?: 'Supervisor Signature' }}</div>
                <div class="sig-role">Verified by · Immediate Supervisor / Mentor</div>
            </td>
        </tr>
    </table>
</body>
</html>
