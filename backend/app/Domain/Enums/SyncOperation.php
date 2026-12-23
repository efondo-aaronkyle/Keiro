<?php

declare(strict_types=1);

namespace App\Domain\Enums;

enum SyncOperation: string
{
    case Upsert = 'upsert';
    case Delete = 'delete';
}
