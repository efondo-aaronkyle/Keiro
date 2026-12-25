<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Domain\Enums\NoteCategory;
use App\Domain\Enums\TaskPriority;
use App\Domain\Enums\TaskStatus;
use App\Models\DevNote;
use App\Models\Task;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

final class SyncApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_batch_push_is_idempotent_and_pull_returns_synced_entities(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $mutationId = (string) Str::uuid();
        $noteId = (string) Str::uuid();
        $timestamp = now()->utc()->toIso8601String();

        $payload = [
            'mutations' => [
                [
                    'mutation_id' => $mutationId,
                    'entity_type' => 'dev_note',
                    'entity_id' => $noteId,
                    'operation' => 'upsert',
                    'payload' => [
                        'title' => 'Offline PWA Safari Fix',
                        'category' => 'til',
                        'content_markdown' => 'Use `navigator.storage.persist()`.',
                        'is_pinned' => true,
                    ],
                    'client_updated_at' => $timestamp,
                ],
            ],
        ];

        $this->postJson('/api/v1/sync', $payload)
            ->assertOk()
            ->assertJsonPath('ok', true)
            ->assertJsonPath('data.outcomes.0.status', 'applied');

        // Replaying the exact same mutation_id must be skipped idempotently
        $this->postJson('/api/v1/sync', $payload)
            ->assertOk()
            ->assertJsonPath('data.outcomes.0.status', 'skipped_duplicate');

        $this->assertDatabaseCount('dev_notes', 1);
        $this->assertDatabaseCount('sync_mutation_logs', 1);

        $this->getJson('/api/v1/sync')
            ->assertOk()
            ->assertJsonPath('ok', true)
            ->assertJsonPath('data.changes.dev_note.0.id', $noteId)
            ->assertJsonPath('data.changes.dev_note.0.title', 'Offline PWA Safari Fix');
    }

    public function test_stale_timestamp_is_skipped_and_tombstone_deletes_propagate(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $noteId = (string) Str::uuid();
        $newerTime = CarbonImmutable::now('UTC');
        $staleTime = $newerTime->subMinutes(10);

        DevNote::query()->create([
            'id' => $noteId,
            'user_id' => $user->id,
            'title' => 'Newer Server Version',
            'category' => NoteCategory::Bug,
            'content_markdown' => 'Fresh fix',
            'is_pinned' => false,
            'client_updated_at' => $newerTime,
        ]);

        // Stale update should lose to newer server version
        $this->postJson('/api/v1/sync', [
            'mutations' => [
                [
                    'mutation_id' => (string) Str::uuid(),
                    'entity_type' => 'dev_note',
                    'entity_id' => $noteId,
                    'operation' => 'upsert',
                    'payload' => ['title' => 'Stale Offline Draft'],
                    'client_updated_at' => $staleTime->toIso8601String(),
                ],
            ],
        ])
            ->assertOk()
            ->assertJsonPath('data.outcomes.0.status', 'skipped_conflict');

        $this->assertDatabaseHas('dev_notes', [
            'id' => $noteId,
            'title' => 'Newer Server Version',
        ]);

        // Newer delete should create a tombstone visible in delta pull
        $deleteTime = $newerTime->addMinute();
        $this->postJson('/api/v1/sync', [
            'mutations' => [
                [
                    'mutation_id' => (string) Str::uuid(),
                    'entity_type' => 'dev_note',
                    'entity_id' => $noteId,
                    'operation' => 'delete',
                    'payload' => [],
                    'client_updated_at' => $deleteTime->toIso8601String(),
                ],
            ],
        ])
            ->assertOk()
            ->assertJsonPath('data.outcomes.0.status', 'applied');

        $pull = $this->getJson('/api/v1/sync')->assertOk();
        $this->assertNotNull($pull->json('data.changes.dev_note.0.deleted_at'));
    }

    public function test_cross_user_uuid_spoofing_is_rejected_during_sync(): void
    {
        $victim = User::factory()->create();
        $attacker = User::factory()->create();
        $victimNoteId = (string) Str::uuid();

        DevNote::query()->create([
            'id' => $victimNoteId,
            'user_id' => $victim->id,
            'title' => 'Private Note',
            'category' => NoteCategory::Bug,
            'content_markdown' => 'Secret details',
            'is_pinned' => false,
            'client_updated_at' => now()->utc()->subHour(),
        ]);

        Sanctum::actingAs($attacker);

        $this->postJson('/api/v1/sync', [
            'mutations' => [
                [
                    'mutation_id' => (string) Str::uuid(),
                    'entity_type' => 'dev_note',
                    'entity_id' => $victimNoteId,
                    'operation' => 'upsert',
                    'payload' => ['title' => 'Hacked Title'],
                    'client_updated_at' => now()->utc()->toIso8601String(),
                ],
            ],
        ])
            ->assertOk()
            ->assertJsonPath('data.outcomes.0.status', 'rejected_forbidden');

        $this->assertDatabaseHas('dev_notes', [
            'id' => $victimNoteId,
            'title' => 'Private Note',
        ]);
    }

    public function test_task_entity_syncs_via_open_closed_registry_and_blocks_cross_user_spoofing(): void
    {
        $owner = User::factory()->create();
        $attacker = User::factory()->create();
        $taskId = (string) Str::uuid();
        $now = CarbonImmutable::now('UTC');

        Sanctum::actingAs($owner);

        $this->postJson('/api/v1/sync', [
            'mutations' => [
                [
                    'mutation_id' => (string) Str::uuid(),
                    'entity_type' => 'task',
                    'entity_id' => $taskId,
                    'operation' => 'upsert',
                    'payload' => [
                        'title' => 'Fix Sanctum token expiry bug',
                        'description' => 'Review token refresh middleware.',
                        'status' => TaskStatus::InProgress->value,
                        'priority' => TaskPriority::High->value,
                        'due_date' => '2026-12-28',
                    ],
                    'client_updated_at' => $now->toIso8601String(),
                ],
            ],
        ])
            ->assertOk()
            ->assertJsonPath('data.outcomes.0.status', 'applied');

        $this->assertDatabaseHas('tasks', [
            'id' => $taskId,
            'user_id' => $owner->id,
            'title' => 'Fix Sanctum token expiry bug',
            'status' => 'in_progress',
            'priority' => 'high',
        ]);

        // Transition to Done and verify completed_at is populated and returned on pull
        $doneTime = $now->addMinutes(5);
        $this->postJson('/api/v1/sync', [
            'mutations' => [
                [
                    'mutation_id' => (string) Str::uuid(),
                    'entity_type' => 'task',
                    'entity_id' => $taskId,
                    'operation' => 'upsert',
                    'payload' => [
                        'title' => 'Fix Sanctum token expiry bug',
                        'description' => 'PR merged.',
                        'status' => TaskStatus::Done->value,
                        'priority' => TaskPriority::High->value,
                        'due_date' => '2026-12-28',
                        'completed_at' => $doneTime->toIso8601String(),
                    ],
                    'client_updated_at' => $doneTime->toIso8601String(),
                ],
            ],
        ])
            ->assertOk()
            ->assertJsonPath('data.outcomes.0.status', 'applied');

        $pull = $this->getJson('/api/v1/sync')->assertOk();
        $pull->assertJsonPath('data.changes.task.0.id', $taskId);
        $pull->assertJsonPath('data.changes.task.0.status', 'done');
        $this->assertNotNull($pull->json('data.changes.task.0.completed_at'));

        // Attacker cannot mutate owner's task UUID
        Sanctum::actingAs($attacker);

        $this->postJson('/api/v1/sync', [
            'mutations' => [
                [
                    'mutation_id' => (string) Str::uuid(),
                    'entity_type' => 'task',
                    'entity_id' => $taskId,
                    'operation' => 'upsert',
                    'payload' => [
                        'title' => 'Tampered Task',
                        'status' => TaskStatus::Todo->value,
                    ],
                    'client_updated_at' => $doneTime->addMinute()->toIso8601String(),
                ],
            ],
        ])
            ->assertOk()
            ->assertJsonPath('data.outcomes.0.status', 'rejected_forbidden');

        $this->assertSame('Fix Sanctum token expiry bug', Task::query()->findOrFail($taskId)->title);
    }
}
