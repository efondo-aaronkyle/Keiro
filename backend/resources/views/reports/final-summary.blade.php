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
            line-height: 1.5;
            margin: 26px;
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
            width: 25%;
            padding: 8px 10px;
            border-right: 1px solid #d4d4d8;
            vertical-align: top;
        }
        .stats-bar td:last-child {
            border-right: none;
        }
        .stat-label {
            font-size: 8.5px;
            text-transform: uppercase;
            color: #52525b;
            letter-spacing: 0.4px;
        }
        .stat-value {
            font-family: DejaVu Sans Mono, monospace;
            font-size: 12px;
            font-weight: bold;
            margin-top: 2px;
        }
        .stat-sub {
            font-size: 9px;
            color: #71717a;
            margin-top: 1px;
        }
        .section-title {
            font-size: 10.5px;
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
            margin-bottom: 5px;
        }
        .skills-wrap {
            margin: 0 0 12px 0;
        }
        .skill-chip {
            display: inline-block;
            border: 1px solid #d4d4d8;
            background-color: #f4f4f5;
            border-radius: 3px;
            padding: 2px 7px;
            margin: 0 4px 5px 0;
            font-family: DejaVu Sans Mono, monospace;
            font-size: 9.5px;
            color: #18181b;
        }
        .learnings-box {
            border: 1px solid #d4d4d8;
            background-color: #fafafa;
            padding: 10px 12px;
            margin-bottom: 18px;
            white-space: pre-line;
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
        <p class="brand">Keiro — Final Internship Summary Report</p>
        <p class="subtitle">
            Coverage: {{ $fromDate }} to {{ $toDate }} · Timezone: {{ $timezone }}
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
                <div class="stat-label">Total Hours</div>
                <div class="stat-value">{{ $metadata['cumulative_formatted'] ?? '00h 00m' }}</div>
                <div class="stat-sub">
                    Goal: {{ $metadata['required_formatted'] ?? '500h 00m' }} ({{ $metadata['completion_percent'] ?? 0 }}%)
                </div>
            </td>
            <td>
                <div class="stat-label">Days Worked</div>
                <div class="stat-value">{{ $metadata['days_worked'] ?? 0 }} {{ ($metadata['days_worked'] ?? 0) === 1 ? 'day' : 'days' }}</div>
                <div class="stat-sub">{{ $metadata['shifts_count'] ?? 0 }} logged shifts</div>
            </td>
            <td>
                <div class="stat-label">Tasks Completed</div>
                <div class="stat-value">{{ $metadata['completed_tasks_count'] ?? 0 }}</div>
                <div class="stat-sub">Finished deliverables</div>
            </td>
            <td>
                <div class="stat-label">Logs &amp; Notes</div>
                <div class="stat-value">{{ ($metadata['standups_count'] ?? 0) + ($metadata['notes_count'] ?? 0) }}</div>
                <div class="stat-sub">
                    {{ $metadata['standups_count'] ?? 0 }} standups · {{ $metadata['notes_count'] ?? 0 }} notes
                </div>
            </td>
        </tr>
    </table>

    <div class="section-title">Internship Overview</div>
    <p class="prose">
        {{ $metadata['overview'] ?: 'Completed internship engineering shifts, daily standups, and assigned software development tasks.' }}
    </p>

    <div class="section-title">Key Accomplishments &amp; Resume Highlights</div>
    @if (!empty($metadata['resume_bullets']))
        <ul class="bullets">
            @foreach ($metadata['resume_bullets'] as $bullet)
                <li>{{ $bullet }}</li>
            @endforeach
        </ul>
    @else
        <p class="prose muted">No accomplishments listed yet.</p>
    @endif

    @if (!empty($metadata['skills']))
        <div class="section-title">Skills &amp; Tools Practiced</div>
        <div class="skills-wrap">
            @foreach ($metadata['skills'] as $skill)
                <span class="skill-chip">{{ $skill }}</span>
            @endforeach
        </div>
    @endif

    <div class="section-title">Key Learnings &amp; Reflection</div>
    <div class="learnings-box">{{ $metadata['notable_learnings'] ?: 'Gained hands-on experience in software engineering workflows, debugging, testing, and team collaboration.' }}</div>

    <table class="signatures">
        <tr>
            <td>
                <div class="sig-line">{{ $metadata['intern_name'] ?? 'Intern Signature' }}</div>
                <div class="sig-role">Prepared by · Student Intern</div>
            </td>
            <td>
                <div class="sig-line">{{ $metadata['supervisor_name'] ?: 'Supervisor Signature' }}</div>
                <div class="sig-role">Certified by · Immediate Supervisor / Mentor</div>
            </td>
        </tr>
    </table>
</body>
</html>
