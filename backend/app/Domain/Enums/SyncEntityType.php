<?php

declare(strict_types=1);

namespace App\Domain\Enums;

enum SyncEntityType: string
{
    case TimeLog = 'time_log';
    case StandupEntry = 'standup_entry';
    case DevNote = 'dev_note';
    case InternshipProfile = 'internship_profile';
    case Task = 'task';
}
