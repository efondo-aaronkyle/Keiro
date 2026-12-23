<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tags', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('name', 64);
            $table->string('slug', 64);
            $table->timestampsTz();

            $table->unique(['user_id', 'slug']);
        });

        Schema::create('taggables', function (Blueprint $table): void {
            $table->foreignUuid('tag_id')->constrained('tags')->cascadeOnDelete();
            $table->string('taggable_type');
            $table->uuid('taggable_id');

            $table->primary(['tag_id', 'taggable_type', 'taggable_id']);
            $table->index(['taggable_type', 'taggable_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('taggables');
        Schema::dropIfExists('tags');
    }
};
