<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ExampleTest extends TestCase
{
    use RefreshDatabase;

    public function test_login_and_public_registration_pages_return_successful_response(): void
    {
        $this->get('/login')->assertOk();
        $this->get('/pendaftaran')->assertOk();
    }
}
