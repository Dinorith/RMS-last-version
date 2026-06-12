<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('settings', function (Blueprint $table) {
            $table->boolean('enable_multi_currency')->default(false)->after('theme');
            $table->string('secondary_currency', 10)->default('KHR')->after('enable_multi_currency');
            $table->decimal('exchange_rate', 10, 2)->default(4000.00)->after('secondary_currency');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('settings', function (Blueprint $table) {
            $table->dropColumn(['enable_multi_currency', 'secondary_currency', 'exchange_rate']);
        });
    }
};
