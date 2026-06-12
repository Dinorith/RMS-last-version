<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\SoftDeletes;

class Payment extends Model
{
    use HasUuids, SoftDeletes;

    protected $fillable = [
        'tenant_id', 'room_id', 'contract_id', 'amount', 'late_fee', 'utility_amount',
        'due_date', 'paid_date', 'status', 'payment_method',
        'month', 'invoice_type', 'billing_period_start', 'billing_period_end',
        'notes', 'receipt_number', 'invoice_number', 'auto_generated', 'user_id',
        'original_amount', 'currency_code', 'exchange_rate_used', 'amount_in_usd',
        'paid_amount', 'currency', 'usd_equivalent',
    ];

    public function owner()
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    protected $casts = [
        'amount'               => 'decimal:2',
        'late_fee'             => 'decimal:2',
        'utility_amount'       => 'decimal:2',
        'due_date'             => 'date',
        'paid_date'            => 'date',
        'billing_period_start' => 'date',
        'billing_period_end'   => 'date',
        'auto_generated'       => 'boolean',
        'original_amount'      => 'decimal:2',
        'exchange_rate_used'   => 'decimal:2',
        'amount_in_usd'        => 'decimal:2',
        'paid_amount'          => 'decimal:2',
        'usd_equivalent'       => 'decimal:2',
    ];

    public function tenant()
    {
        return $this->belongsTo(Tenant::class);
    }

    public function room()
    {
        return $this->belongsTo(Room::class);
    }

    public function contract()
    {
        return $this->belongsTo(Contract::class);
    }

    /**
     * Generate clean, professional sequential invoice numbers
     * Format: INV-YYYY-000001
     * Uses MAX to avoid duplicates from soft-deleted records or race conditions
     */
    public static function generateInvoiceNumber(): string
    {
        $year = now()->format('Y');
        $prefix = "INV-{$year}-";
        $prefixLen = strlen($prefix);

        // Include soft-deleted records to avoid reusing numbers
        $maxNumber = self::withTrashed()
            ->whereNotNull('invoice_number')
            ->where('invoice_number', 'like', "{$prefix}%")
            ->selectRaw("MAX(CAST(SUBSTR(invoice_number, ?) AS INTEGER)) as max_seq", [$prefixLen + 1])
            ->value('max_seq');

        $next = ($maxNumber ?? 0) + 1;

        return sprintf('INV-%s-%06d', $year, $next);
    }

    /**
     * Get total amount due (rent + late fee + utility)
     */
    public function getTotalAttribute(): float
    {
        return round((float)$this->amount + (float)$this->late_fee + (float)$this->utility_amount, 2);
    }
}
