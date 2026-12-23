<?php

declare(strict_types=1);

namespace App\Domain\ValueObjects;

use InvalidArgumentException;

final readonly class WorkDuration
{
    private function __construct(
        private int $minutes,
    ) {
        if ($minutes < 0) {
            throw new InvalidArgumentException('WorkDuration minutes cannot be negative.');
        }
    }

    public static function fromMinutes(int $minutes): self
    {
        return new self($minutes);
    }

    public static function zero(): self
    {
        return new self(0);
    }

    public function minutes(): int
    {
        return $this->minutes;
    }

    public function add(self $other): self
    {
        return new self($this->minutes + $other->minutes);
    }

    public function toFormattedString(): string
    {
        $hours = intdiv($this->minutes, 60);
        $remainingMinutes = $this->minutes % 60;

        return sprintf('%02dh %02dm', $hours, $remainingMinutes);
    }
}
