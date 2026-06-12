<?php

namespace App\Http\Controllers;

use App\Models\Setting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SettingController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $settings = $this->scopeByOwner(Setting::query(), $request)->first();
        if (!$settings) {
            $settings = Setting::create([
                'user_id' => $request->user()->id,
                'property_name' => $request->user()->name . "'s Property",
                'currency' => 'USD',
                'timezone' => 'Asia/Phnom_Penh',
                'theme' => 'light',
                'enable_multi_currency' => false,
                'secondary_currency' => 'KHR',
                'exchange_rate' => 4100.00,
            ]);
        }

        return $this->success([
            'propertyName' => $settings->property_name,
            'address'      => $settings->address,
            'phone'        => $settings->phone,
            'email'        => $settings->email,
            'currency'     => $settings->currency,
            'timezone'     => $settings->timezone,
            'theme'        => $settings->theme,
            'lateFee'      => [
                'amount'         => (float) $settings->late_fee_amount,
                'type'           => $settings->late_fee_type,
                'gracePeriodDays'=> (int)   $settings->grace_period_days,
            ],
            'invoiceDueDay'        => (int) $settings->invoice_due_day,
            'enableMultiCurrency'  => (bool) $settings->enable_multi_currency,
            'secondaryCurrency'    => $settings->secondary_currency,
            'exchangeRate'         => (float) $settings->exchange_rate,
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        $v = $request->validate([
            'propertyName'        => 'sometimes|string|max:255',
            'address'             => 'nullable|string|max:500',
            'phone'               => 'nullable|string|max:50',
            'email'               => 'nullable|email|max:255',
            'lateFeeAmount'       => 'nullable|numeric|min:0',
            'lateFeeType'         => 'nullable|in:fixed,percentage',
            'gracePeriodDays'     => 'nullable|integer|min:0|max:30',
            'invoiceDueDay'       => 'nullable|integer|min:1|max:28',
            'enableMultiCurrency' => 'sometimes|boolean',
            'secondaryCurrency'   => 'sometimes|string|max:10',
            'exchangeRate'        => 'sometimes|numeric|min:0',
        ]);

        $settings = $this->scopeByOwner(Setting::query(), $request)->first();

        if (!$settings) {
            $settings = Setting::create([
                'user_id' => $request->user()->id,
                'property_name' => $request->user()->name . "'s Property",
                'currency' => 'USD',
                'timezone' => 'Asia/Phnom_Penh',
                'theme' => 'light',
                'enable_multi_currency' => false,
                'secondary_currency' => 'KHR',
                'exchange_rate' => 4100.00,
            ]);
        }

        $data = [];
        if (isset($v['propertyName']))   $data['property_name']      = $v['propertyName'];
        if (array_key_exists('address', $v)) $data['address']         = $v['address'];
        if (array_key_exists('phone', $v))   $data['phone']           = $v['phone'];
        if (array_key_exists('email', $v))   $data['email']           = $v['email'];
        // Currency is hardcoded to USD — not changeable
        // Timezone is hardcoded to Asia/Phnom_Penh — not changeable
        if (isset($v['lateFeeAmount']))   $data['late_fee_amount']    = $v['lateFeeAmount'];
        if (isset($v['lateFeeType']))     $data['late_fee_type']      = $v['lateFeeType'];
        if (isset($v['gracePeriodDays'])) $data['grace_period_days']  = $v['gracePeriodDays'];
        if (isset($v['invoiceDueDay']))   $data['invoice_due_day']    = $v['invoiceDueDay'];
        if (isset($v['enableMultiCurrency'])) $data['enable_multi_currency'] = $v['enableMultiCurrency'];
        if (isset($v['secondaryCurrency']))   $data['secondary_currency']   = $v['secondaryCurrency'];
        
        $oldRate = $settings->exchange_rate;
        if (isset($v['exchangeRate']))        $data['exchange_rate']        = $v['exchangeRate'];

        $settings->update($data);

        // Record history log if the exchange rate value has changed
        if (isset($v['exchangeRate']) && floatval($oldRate) !== floatval($v['exchangeRate'])) {
            \App\Models\ExchangeRateHistory::create([
                'user_id' => $request->user()->id,
                'currency_code' => $v['secondaryCurrency'] ?? $settings->secondary_currency ?? 'KHR',
                'rate' => $v['exchangeRate'],
            ]);
        }

        return $this->success($settings->fresh(), 'Settings updated successfully');
    }

    public function exchangeRateHistory(Request $request): JsonResponse
    {
        $history = $this->scopeByOwner(\App\Models\ExchangeRateHistory::query(), $request)
            ->orderBy('created_at', 'desc')
            ->get();
            
        return $this->success($history);
    }

    public function profile(Request $request): JsonResponse
    {
        $user = $request->user();
        return $this->success([
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'created_at' => $user->created_at,
        ]);
    }

    public function updateProfile(Request $request): JsonResponse
    {
        $v = $request->validate([
            'name' => 'sometimes|string|max:255',
            'email' => 'sometimes|email|unique:users,email,' . $request->user()->id,
        ]);

        $request->user()->update($v);
        return $this->success($request->user()->fresh(), 'Profile updated successfully');
    }
}
