<?php

namespace App\Guards;

use Illuminate\Auth\RequestGuard;
use Illuminate\Http\Request;

class JwtRequestGuard extends RequestGuard
{
    public function setRequest(Request $request)
    {
        $this->user = null;

        return parent::setRequest($request);
    }
}
