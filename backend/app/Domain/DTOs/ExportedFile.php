<?php

declare(strict_types=1);

namespace App\Domain\DTOs;

final readonly class ExportedFile
{
    public function __construct(
        public string $filename,
        public string $mimeType,
        public string $contents,
    ) {}
}
