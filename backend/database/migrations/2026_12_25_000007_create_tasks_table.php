<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tasks', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('title');
            $table->text('description')->default('');
            $table->string('status', 24)->default('todo');
            $table->string('priority', 16)->default('medium');
            $table->date('due_date')->nullable();
            $table->timestampTz('completed_at')->nullable();
            $table->timestampTz('client_updated_at');
            $table->softDeletesTz();
            $table->timestampsTz();

            $table->index(['user_id', 'updated_at']);
            $table->index(['user_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tasks');
    }
};
