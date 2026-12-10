<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();

        if (! $user || ! $user->peran || ! in_array($user->peran->value, $roles, true)) {
            abort(403, 'Akses ditolak. Peran Anda tidak memiliki kewenangan pada fitur ini.');
        }

        return $next($request);
    }
}
