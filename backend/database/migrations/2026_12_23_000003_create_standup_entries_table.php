<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('standup_entries', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained('users')->cascadeOnDelete();
            $table->date('entry_date');
            $table->text('yesterday')->default('');
            $table->text('today')->default('');
            $table->text('blockers')->default('');
            $table->timestampTz('client_updated_at');
            $table->softDeletesTz();
            $table->timestampsTz();

            $table->index(['user_id', 'entry_date']);
            $table->index(['user_id', 'updated_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('standup_entries');
    }
};
