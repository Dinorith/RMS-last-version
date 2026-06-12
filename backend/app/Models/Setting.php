<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Concerns\HasUuids;

class Setting extends Model
{
    use HasUuids;

    protected $fillable = [
        'property_name', 'address', 'phone', 'email', 
        'currency', 'timezone', 'theme',
        'electricity_rate', 'water_rate',
        'late_fee_amount', 'late_fee_type', 'grace_period_days', 'invoice_due_day',
        'room_types', 'user_id',
        'enable_multi_currency', 'secondary_currency', 'exchange_rate',
    ];

    public function owner()
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    protected $casts = [
        'electricity_rate' => 'decimal:2',
        'water_rate' => 'decimal:2',
        'late_fee_amount' => 'decimal:2',
        'grace_period_days' => 'integer',
        'invoice_due_day' => 'integer',
        'room_types' => 'array',
        'enable_multi_currency' => 'boolean',
        'exchange_rate' => 'decimal:2',
    ];
}
