<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('time_logs', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained('users')->cascadeOnDelete();
            $table->date('work_date');
            $table->timestampTz('clock_in_at');
            $table->timestampTz('clock_out_at')->nullable();
            $table->unsignedInteger('break_minutes')->default(0);
            $table->unsignedInteger('duration_minutes')->default(0);
            $table->string('shift_type', 24)->default('regular');
            $table->text('summary_note')->default('');
            $table->timestampTz('client_updated_at');
            $table->softDeletesTz();
            $table->timestampsTz();

            $table->index(['user_id', 'work_date']);
            $table->index(['user_id', 'updated_at']);
        });

        if (DB::getDriverName() === 'pgsql') {
            DB::statement('ALTER TABLE time_logs ADD CONSTRAINT chk_time_logs_break_minutes CHECK (break_minutes >= 0)');
            DB::statement('ALTER TABLE time_logs ADD CONSTRAINT chk_time_logs_duration_minutes CHECK (duration_minutes >= 0)');
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('time_logs');
    }
};
