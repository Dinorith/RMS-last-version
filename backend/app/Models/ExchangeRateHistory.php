<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Concerns\HasUuids;

class ExchangeRateHistory extends Model
{
    use HasUuids;

    protected $table = 'exchange_rate_histories';

    protected $fillable = [
        'user_id',
        'currency_code',
        'rate',
    ];

    protected $casts = [
        'rate' => 'decimal:2',
    ];

    public function owner()
    {
        return $this->belongsTo(User::class, 'user_id');
    }
}
