<?php

declare(strict_types=1);

namespace App\Domain\Enums;

enum NoteCategory: string
{
    case Bug = 'bug';
    case Til = 'til';
    case Snippet = 'snippet';
    case Architecture = 'architecture';
}
