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
        Schema::table('contracts', function (Blueprint $table) {
            $table->string('selected_currency', 10)->default('USD')->after('rent_amount');
            $table->decimal('exchange_rate_used', 10, 2)->default(1.00)->after('selected_currency');
            $table->decimal('converted_usd_amount', 12, 2)->nullable()->after('exchange_rate_used');
        });

        Schema::table('payments', function (Blueprint $table) {
            $table->decimal('original_amount', 12, 2)->nullable()->after('amount');
            $table->string('currency_code', 10)->default('USD')->after('original_amount');
            $table->decimal('exchange_rate_used', 10, 2)->default(1.00)->after('currency_code');
            $table->decimal('amount_in_usd', 12, 2)->nullable()->after('exchange_rate_used');
            
            // Payment processed fields
            $table->decimal('paid_amount', 12, 2)->nullable()->after('status');
            $table->string('currency', 10)->default('USD')->after('paid_amount');
            $table->decimal('usd_equivalent', 12, 2)->nullable()->after('currency');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('contracts', function (Blueprint $table) {
            $table->dropColumn(['selected_currency', 'exchange_rate_used', 'converted_usd_amount']);
        });

        Schema::table('payments', function (Blueprint $table) {
            $table->dropColumn([
                'original_amount',
                'currency_code',
                'exchange_rate_used',
                'amount_in_usd',
                'paid_amount',
                'currency',
                'usd_equivalent'
            ]);
        });
    }
};
