<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('internship_profiles', function (Blueprint $table): void {
            $table->jsonb('excluded_dates')->default('[]')->after('start_date');
        });
    }

    public function down(): void
    {
        Schema::table('internship_profiles', function (Blueprint $table): void {
            $table->dropColumn('excluded_dates');
        });
    }
};
