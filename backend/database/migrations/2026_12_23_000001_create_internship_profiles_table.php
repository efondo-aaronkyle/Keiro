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
        Schema::create('internship_profiles', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->unique()->constrained('users')->cascadeOnDelete();
            $table->string('company_name')->default('');
            $table->string('supervisor_name')->default('');
            $table->string('role_title')->default('Software Developer Intern');
            $table->unsignedInteger('required_minutes')->default(30000); // 500 hours
            $table->unsignedInteger('default_break_minutes')->default(60);
            $table->string('timezone', 64)->default('Asia/Manila');
            $table->date('start_date')->nullable();
            $table->timestampTz('client_updated_at');
            $table->timestampsTz();
        });

        if (DB::getDriverName() === 'pgsql') {
            DB::statement('ALTER TABLE internship_profiles ADD CONSTRAINT chk_internship_required_minutes CHECK (required_minutes > 0)');
            DB::statement('ALTER TABLE internship_profiles ADD CONSTRAINT chk_internship_break_minutes CHECK (default_break_minutes >= 0)');
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('internship_profiles');
    }
};
