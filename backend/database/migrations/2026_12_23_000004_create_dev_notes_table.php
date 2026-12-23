<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('dev_notes', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('title');
            $table->string('category', 32)->default('til');
            $table->text('content_markdown')->default('');
            $table->boolean('is_pinned')->default(false);
            $table->timestampTz('client_updated_at');
            $table->softDeletesTz();
            $table->timestampsTz();

            $table->index(['user_id', 'updated_at']);
            $table->index(['user_id', 'category']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('dev_notes');
    }
};
