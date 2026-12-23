<?php

declare(strict_types=1);

namespace App\Domain\Sync;

use App\Domain\Contracts\SyncEntityHandlerInterface;
use App\Domain\Enums\SyncEntityType;
use InvalidArgumentException;

final class SyncHandlerRegistry
{
    /** @var array<string, SyncEntityHandlerInterface> */
    private array $handlers = [];

    /**
     * @param  iterable<SyncEntityHandlerInterface>  $handlers
     */
    public function __construct(iterable $handlers)
    {
        foreach ($handlers as $handler) {
            $this->handlers[$handler->entityType()->value] = $handler;
        }
    }

    public function for(SyncEntityType $entityType): SyncEntityHandlerInterface
    {
        if (! isset($this->handlers[$entityType->value])) {
            throw new InvalidArgumentException("No sync handler registered for {$entityType->value}.");
        }

        return $this->handlers[$entityType->value];
    }

    /**
     * @return list<SyncEntityHandlerInterface>
     */
    public function all(): array
    {
        return array_values($this->handlers);
    }
}
